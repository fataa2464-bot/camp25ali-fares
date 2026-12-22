import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  createScheduleTask,
  deleteScheduleTask,
  getCampSnapshot,
  resolveAndBindMember,
  toggleStudyTask,
  updateAllowlistEmails,
  updateTaskDetails,
} from './src/db/camp-service.ts';
import type { CompetitorKey, WsServerEvent } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] ?? 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Health endpoint (no DB probe on startup)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Track authenticated WebSocket clients for live presence & broadcasting
interface AuthedSocket extends WebSocket {
  competitorKey?: CompetitorKey;
  uid?: string;
  isAuthed?: boolean;
  isAlive?: boolean;
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function getOnlineMap(): Record<CompetitorKey, boolean> {
  const online: Record<CompetitorKey, boolean> = { faris: false, ali: false };
  wss.clients.forEach((client) => {
    const sock = client as AuthedSocket;
    if (sock.readyState === WebSocket.OPEN && sock.isAuthed && sock.competitorKey) {
      online[sock.competitorKey] = true;
    }
  });
  return online;
}

function broadcastEvent(event: WsServerEvent) {
  const payload = JSON.stringify(event);
  wss.clients.forEach((client) => {
    const sock = client as AuthedSocket;
    if (sock.readyState === WebSocket.OPEN && sock.isAuthed) {
      sock.send(payload);
    }
  });
}

function broadcastPresence() {
  broadcastEvent({ type: 'presence:update', online: getOnlineMap() });
}

wss.on('connection', (ws) => {
  const sock = ws as AuthedSocket;
  sock.isAlive = true;
  sock.isAuthed = false;

  const authTimeout = setTimeout(() => {
    if (!sock.isAuthed) {
      sock.send(JSON.stringify({ type: 'auth:error', error: 'انتهت مهلة توثيق الاتصال.' }));
      sock.close(4001, 'Auth timeout');
    }
  }, 8000);

  sock.on('pong', () => {
    sock.isAlive = true;
  });

  sock.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
      if (msg.type === 'auth' && typeof msg.token === 'string' && !sock.isAuthed) {
        const decoded = await adminAuth.verifyIdToken(msg.token);
        const member = await resolveAndBindMember({
          uid: decoded.uid,
          email: decoded.email ?? '',
          picture: decoded.picture ?? null,
        });
        clearTimeout(authTimeout);
        sock.isAuthed = true;
        sock.uid = member.uid;
        sock.competitorKey = member.competitorKey;
        sock.send(
          JSON.stringify({
            type: 'auth:ok',
            competitorKey: member.competitorKey,
            online: getOnlineMap(),
          } satisfies WsServerEvent),
        );
        broadcastPresence();
      }
    } catch (error) {
      console.error('[WS] Auth failed:', error);
      clearTimeout(authTimeout);
      sock.send(
        JSON.stringify({
          type: 'auth:error',
          error: 'فشل التحقق من الهوية للاتصال المباشر.',
        } satisfies WsServerEvent),
      );
      sock.close(4003, 'Unauthorized');
    }
  });

  sock.on('close', () => {
    clearTimeout(authTimeout);
    if (sock.isAuthed) {
      broadcastPresence();
    }
  });
});

// Keepalive ping every 30s to clean stale sockets
const heartbeat = setInterval(() => {
  wss.clients.forEach((client) => {
    const sock = client as AuthedSocket;
    if (sock.isAlive === false) {
      sock.terminate();
      return;
    }
    sock.isAlive = false;
    sock.ping();
  });
}, 30000);

wss.on('close', () => {
  clearInterval(heartbeat);
});

// Helper to translate route errors cleanly
function handleRouteError(res: express.Response, error: unknown, fallback: string) {
  const statusCode =
    error instanceof Error && (error as Error & { statusCode?: number }).statusCode
      ? (error as Error & { statusCode?: number }).statusCode!
      : 500;
  if (statusCode >= 500) {
    console.error('[API Error]', error);
  }
  const message = error instanceof Error ? error.message : fallback;
  res.status(statusCode).json({ error: message });
}

// Validation schemas
const toggleTaskSchema = z.object({
  isCompleted: z.boolean(),
});

const subjectEnum = z.enum(['physics', 'history', 'arabic', 'english', 'review', 'activity']);

const updateTaskSchema = z.object({
  title: z.string().trim().min(2, 'العنوان قصير جدًا').max(140, 'العنوان طويل جدًا'),
  durationHours: z.number().finite().min(0.5).max(10),
  subject: subjectEnum,
  dayNumber: z.number().int().min(1).max(25),
});

const createTaskSchema = updateTaskSchema.extend({
  competitorKey: z.enum(['faris', 'ali']),
});

const allowlistSchema = z.object({
  farisEmail: z.string().trim().email('بريد فارس غير صحيح').or(z.literal('')).nullable().optional(),
  aliEmail: z.string().trim().email('بريد علي غير صحيح').or(z.literal('')).nullable().optional(),
});

// Resolve current authenticated member & return full synchronized camp snapshot
app.get('/api/camp/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });
    const snapshot = await getCampSnapshot(member, getOnlineMap());
    res.json(snapshot);
  } catch (error) {
    handleRouteError(res, error, 'تعذر تحميل بيانات الكامب.');
  }
});

// Toggle task completion with strict ownership + sequential day-unlock check
app.patch('/api/tasks/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params['id']);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'معرّف المهمة غير صالح.' });
      return;
    }

    const parsed = toggleTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'البيانات المرسلة غير صالحة.' });
      return;
    }

    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });

    const result = await toggleStudyTask(member, taskId, parsed.data.isCompleted);
    const snapshot = await getCampSnapshot(member, getOnlineMap());

    // Broadcast delta notifications to both clients immediately
    broadcastEvent({
      type: 'task:updated',
      competitorKey: member.competitorKey,
      dayNumber: result.dayNumber,
      taskTitle: result.task.title,
      messageAr: result.activity.messageAr,
      pointsDelta: result.activity.pointsDelta,
      activity: result.activity,
    });

    if (result.dayJustCompleted && result.dayActivity) {
      broadcastEvent({
        type: 'day:completed',
        competitorKey: member.competitorKey,
        dayNumber: result.dayNumber,
        taskTitle: `اليوم ${result.dayNumber}`,
        messageAr: result.dayActivity.messageAr,
        pointsDelta: result.dayActivity.pointsDelta,
        activity: result.dayActivity,
      });
    }

    broadcastEvent({ type: 'state:refresh' });

    res.json({
      result,
      snapshot,
    });
  } catch (error) {
    handleRouteError(res, error, 'تعذر تحديث حالة المهمة.');
  }
});

// Edit an existing task (admin or task owner)
app.put('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params['id']);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'معرّف المهمة غير صالح.' });
      return;
    }

    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التعديل غير صالحة.' });
      return;
    }

    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });

    await updateTaskDetails(member, taskId, parsed.data);
    const snapshot = await getCampSnapshot(member, getOnlineMap());
    broadcastEvent({ type: 'schedule:updated', competitorKey: member.competitorKey });
    broadcastEvent({ type: 'state:refresh' });
    res.json({ snapshot });
  } catch (error) {
    handleRouteError(res, error, 'تعذر تعديل المهمة.');
  }
});

// Create a new task
app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات المهمة غير صالحة.' });
      return;
    }

    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });

    await createScheduleTask(member, parsed.data);
    const snapshot = await getCampSnapshot(member, getOnlineMap());
    broadcastEvent({ type: 'schedule:updated', competitorKey: parsed.data.competitorKey });
    broadcastEvent({ type: 'state:refresh' });
    res.status(201).json({ snapshot });
  } catch (error) {
    handleRouteError(res, error, 'تعذر إضافة المهمة.');
  }
});

// Delete a task
app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params['id']);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'معرّف المهمة غير صالح.' });
      return;
    }

    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });

    await deleteScheduleTask(member, taskId);
    const snapshot = await getCampSnapshot(member, getOnlineMap());
    broadcastEvent({ type: 'schedule:updated', competitorKey: member.competitorKey });
    broadcastEvent({ type: 'state:refresh' });
    res.json({ snapshot });
  } catch (error) {
    handleRouteError(res, error, 'تعذر حذف المهمة.');
  }
});

// Admin settings: bind Faris / Ali Gmail accounts
app.put('/api/camp/settings/emails', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = allowlistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'البريد الإلكتروني غير صحيح.' });
      return;
    }

    const member = await resolveAndBindMember({
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      picture: req.user!.picture ?? null,
    });

    await updateAllowlistEmails(member, {
      farisEmail: parsed.data.farisEmail === '' ? null : parsed.data.farisEmail,
      aliEmail: parsed.data.aliEmail === '' ? null : parsed.data.aliEmail,
    });
    const snapshot = await getCampSnapshot(member, getOnlineMap());
    broadcastEvent({ type: 'state:refresh' });
    res.json({ snapshot });
  } catch (error) {
    handleRouteError(res, error, 'تعذر حفظ حسابات Google.');
  }
});

// Mount Vite middleware in dev or serve built SPA in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`25 DAY STUDY CAMP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
