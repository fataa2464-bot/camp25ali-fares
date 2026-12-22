import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import confetti from 'canvas-confetti';
import { LogOut, RefreshCw } from 'lucide-react';
import { auth, authFetch, getFreshIdToken, logOut, signInWithGoogle } from './lib/firebase';
import type {
  CampSnapshotDTO,
  CompetitorKey,
  StudyTaskDTO,
  WsServerEvent,
} from './shared/types';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { ScheduleView } from './components/ScheduleView';
import { ActivityView } from './components/ActivityView';
import { SettingsView } from './components/SettingsView';
import { ToastBanner, type ToastItem } from './components/ToastBanner';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TOJI_BG_PATH } from './components/SubjectMeta';

type ActiveTab = 'dashboard' | 'faris' | 'ali' | 'activity' | 'settings';

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<CampSnapshotDTO | null>(null);
  const [loadingCamp, setLoadingCamp] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'online' | 'syncing' | 'reconnecting'>('reconnecting');

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedDays, setSelectedDays] = useState<Record<CompetitorKey, number>>({
    faris: 1,
    ali: 1,
  });
  const [togglingTaskId, setTogglingTaskId] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const myKeyRef = useRef<CompetitorKey | null>(null);
  const didInitDayRef = useRef(false);

  const pushToast = useCallback(
    (tone: ToastItem['tone'], title: string, message: string, durationMs = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ id, tone, title, message }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchCampState = useCallback(async (silent = false) => {
    if (!silent) setLoadingCamp(true);
    else setSyncStatus('syncing');

    try {
      const res = await authFetch('/api/camp/state');
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error ?? 'تعذر التحقق من صلاحية الحساب.');
        setSnapshot(null);
        return;
      }

      const next = data as CampSnapshotDTO;
      setAuthError(null);
      setSnapshot(next);
      myKeyRef.current = next.me.competitorKey;

      if (!didInitDayRef.current) {
        didInitDayRef.current = true;
        setSelectedDays({
          faris: next.stats.faris.unlockedDay,
          ali: next.stats.ali.unlockedDay,
        });
      }
    } catch (err) {
      if (!silent) {
        setAuthError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.');
      }
    } finally {
      setLoadingCamp(false);
    }
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setSnapshot(null);
        myKeyRef.current = null;
        didInitDayRef.current = false;
        setSyncStatus('reconnecting');
      }
    });
    return () => unsub();
  }, []);

  // Load camp state once signed in
  useEffect(() => {
    if (firebaseUser) {
      fetchCampState(false);
    }
  }, [firebaseUser, fetchCampState]);

  // Authenticated WebSocket connection for instant real-time sync
  useEffect(() => {
    if (!firebaseUser || !snapshot?.me) return;

    let cancelled = false;

    const connectWs = async () => {
      if (cancelled) return;
      try {
        const token = await getFreshIdToken();
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.addEventListener('open', () => {
          ws.send(JSON.stringify({ type: 'auth', token }));
        });

        ws.addEventListener('message', (evt) => {
          try {
            const event = JSON.parse(evt.data) as WsServerEvent;
            if (event.type === 'auth:ok') {
              reconnectAttemptRef.current = 0;
              setSyncStatus('online');
              if (event.online) {
                setSnapshot((prev) =>
                  prev
                    ? {
                        ...prev,
                        participants: {
                          faris: { ...prev.participants.faris, isOnline: event.online!.faris },
                          ali: { ...prev.participants.ali, isOnline: event.online!.ali },
                        },
                      }
                    : prev,
                );
              }
            } else if (event.type === 'presence:update' && event.online) {
              setSnapshot((prev) =>
                prev
                  ? {
                      ...prev,
                      participants: {
                        faris: { ...prev.participants.faris, isOnline: event.online!.faris },
                        ali: { ...prev.participants.ali, isOnline: event.online!.ali },
                      },
                    }
                  : prev,
              );
            } else if (event.type === 'state:refresh') {
              fetchCampState(true).finally(() => setSyncStatus('online'));
            } else if (
              (event.type === 'task:updated' || event.type === 'day:completed') &&
              event.competitorKey &&
              event.competitorKey !== myKeyRef.current
            ) {
              const actor = event.competitorKey === 'faris' ? 'فارس' : 'علي';
              if (event.type === 'day:completed') {
                pushToast(
                  'celebrate',
                  `تحديث لحظي — ${actor} أنهى يومًا كاملًا!`,
                  event.messageAr ?? `أتمّ ${actor} اليوم ${event.dayNumber}.`,
                  6000,
                );
              } else if ((event.pointsDelta ?? 0) > 0) {
                pushToast(
                  'info',
                  `تحديث لحظي من ${actor}`,
                  event.messageAr ?? `أنجز ${actor} مهمة جديدة.`,
                );
              }
            }
          } catch {
            // ignore malformed event frames
          }
        });

        ws.addEventListener('close', () => {
          if (cancelled) return;
          setSyncStatus('reconnecting');
          const delay = Math.min(10000, 1000 * Math.pow(1.6, reconnectAttemptRef.current));
          reconnectAttemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(() => {
            connectWs();
          }, delay);
        });
      } catch {
        setSyncStatus('reconnecting');
      }
    };

    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [firebaseUser, snapshot?.me?.uid, fetchCampState, pushToast]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تم إلغاء تسجيل الدخول.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setSnapshot(null);
    setAuthError(null);
    setActiveTab('dashboard');
  };

  const handleToggleTask = async (task: StudyTaskDTO) => {
    if (!snapshot) return;
    setTogglingTaskId(task.id);
    setSyncStatus('syncing');

    try {
      const res = await authFetch(`/api/tasks/${task.id}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !task.isCompleted }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast('error', 'لا يمكن التعديل', data.error ?? 'حدث خطأ أثناء حفظ المهمة.');
        return;
      }

      setSnapshot(data.snapshot);
      setSyncStatus('online');

      if (data.result.dayJustCompleted) {
        confetti({
          particleCount: 110,
          spread: 75,
          origin: { y: 0.65 },
          colors: ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'],
        });
        pushToast(
          'celebrate',
          `تهانينا! اكتمل اليوم ${data.result.dayNumber}`,
          data.result.motivationalMessage,
          6500,
        );
      } else if (!task.isCompleted) {
        pushToast('success', 'تم الإنجاز', data.result.motivationalMessage, 3200);
      }
    } catch (err) {
      pushToast(
        'error',
        'خطأ في المزامنة',
        err instanceof Error ? err.message : 'تعذر حفظ التغيير على الخادم.',
      );
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleOpenSchedule = (competitor: CompetitorKey, dayNumber?: number) => {
    setActiveTab(competitor);
    if (dayNumber) {
      setSelectedDays((prev) => ({ ...prev, [competitor]: dayNumber }));
    }
  };

  // Loading state before Firebase Auth resolves
  if (!authReady || (firebaseUser && loadingCamp && !snapshot && !authError)) {
    return (
      <div className="min-h-screen bg-[#090B10] flex flex-col items-center justify-center gap-4 text-slate-300">
        <RefreshCw className="w-6 h-6 text-blue-500 animate-spin" />
        <p className="text-sm">جاري تحميل بيانات الكامب...</p>
      </div>
    );
  }

  // Signed out OR unauthorized Google account
  if (!firebaseUser || !snapshot) {
    return (
      <LoginScreen
        loading={authBusy || loadingCamp}
        error={authError}
        signedInEmail={firebaseUser?.email}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'dashboard', label: 'لوحة المنافسة' },
    { id: 'faris', label: 'جدول فارس' },
    { id: 'ali', label: 'جدول علي' },
    { id: 'activity', label: 'السجل' },
    { id: 'settings', label: 'الإعدادات' },
  ];

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col relative isolate">
      {/* Full-app atmospheric Toji background */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src={TOJI_BG_PATH}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top opacity-28 scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090B10]/75 via-[#090B10]/70 to-[#090B10]/92" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.12),transparent_60%)]" />
      </div>

      {/* Top Bar Contract: Single Row, 3 Zones */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090B10]/85 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            dir="ltr"
            className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            FARIS × ALI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'border-blue-500 text-white font-semibold'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-600 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج ({snapshot.me.arabicName})</span>
              <span className="sm:hidden">خروج</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav className="md:hidden flex items-center gap-1 px-3 pb-2 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'bg-slate-800 text-white font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            snapshot={snapshot}
            syncStatus={syncStatus}
            onOpenSchedule={handleOpenSchedule}
            onOpenActivity={() => setActiveTab('activity')}
          />
        )}

        {(activeTab === 'faris' || activeTab === 'ali') && (
          <ScheduleView
            snapshot={snapshot}
            competitor={activeTab}
            selectedDay={selectedDays[activeTab]}
            togglingTaskId={togglingTaskId}
            onSelectDay={(dayNum) =>
              setSelectedDays((prev) => ({ ...prev, [activeTab]: dayNum }))
            }
            onToggleTask={handleToggleTask}
            onSnapshotUpdate={setSnapshot}
            onNotify={(tone, title, message) => pushToast(tone, title, message)}
          />
        )}

        {activeTab === 'activity' && <ActivityView activities={snapshot.activities} />}

        {activeTab === 'settings' && (
          <SettingsView
            snapshot={snapshot}
            onSnapshotUpdate={setSnapshot}
            onNotify={(tone, title, message) => pushToast(tone, title, message)}
          />
        )}
      </main>

      <OfflineIndicator />
      <ToastBanner toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
