import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  campConfig,
  campDays,
  campParticipants,
  dayCompletions,
  studyTasks,
} from './schema.ts';
import { buildAliTasks, buildCampDays, buildFarisTasks } from './seed-data.ts';
import {
  calculateTaskPoints,
  DAY_BONUS_POINTS,
  getArabicMotivationalMessage,
  type ActivityLogDTO,
  type CampSnapshotDTO,
  type CompetitorKey,
  type CompetitorStatsDTO,
  type DayStatusDTO,
  type ParticipantDTO,
  type StudyTaskDTO,
  type SubjectKey,
} from '../shared/types.ts';

let seedPromise: Promise<void> | null = null;

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DB] ${context}:`, error);
  throw new Error('تعذر تنفيذ العملية في قاعدة البيانات الآن. يرجى المحاولة مرة أخرى.', {
    cause: error,
  });
}

function normalizeEmail(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

function getEnvAllowlist() {
  return {
    farisEmail: normalizeEmail(process.env['FARIS_EMAIL']),
    aliEmail: normalizeEmail(process.env['ALI_EMAIL']),
    adminEmail: normalizeEmail(process.env['CAMP_ADMIN_EMAIL']),
  };
}

export async function ensureCampSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existingConfig = await db.select().from(campConfig).limit(1);
        if (existingConfig.length === 0) {
          const env = getEnvAllowlist();
          await db.insert(campConfig).values({
            name: '25 DAY STUDY CAMP | FARIS × ALI',
            startDate: '2026-12-22',
            endDate: '2027-01-15',
            totalDays: 25,
            farisEmailAllowlist: env.farisEmail,
            aliEmailAllowlist: env.aliEmail,
          });
        }

        const existingParticipants = await db.select().from(campParticipants);
        const existingKeys = new Set(existingParticipants.map((p) => p.competitorKey));
        if (!existingKeys.has('faris')) {
          await db
            .insert(campParticipants)
            .values({
              competitorKey: 'faris',
              displayName: 'FARIS',
              arabicName: 'فارس',
              isAdmin: true,
            })
            .onConflictDoNothing();
        }
        if (!existingKeys.has('ali')) {
          await db
            .insert(campParticipants)
            .values({
              competitorKey: 'ali',
              displayName: 'ALI',
              arabicName: 'علي',
              isAdmin: false,
            })
            .onConflictDoNothing();
        }

        const existingDays = await db.select({ count: sql<number>`count(*)::int` }).from(campDays);
        if ((existingDays[0]?.count ?? 0) === 0) {
          await db.insert(campDays).values(buildCampDays()).onConflictDoNothing();
        }

        const existingTasks = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(studyTasks);
        if ((existingTasks[0]?.count ?? 0) === 0) {
          await db.insert(studyTasks).values([...buildFarisTasks(), ...buildAliTasks()]);
        }
      } catch (error) {
        seedPromise = null;
        wrapDbError('ensureCampSeeded', error);
      }
    })();
  }
  return seedPromise;
}

export interface ResolvedMember {
  uid: string;
  email: string;
  competitorKey: CompetitorKey;
  isAdmin: boolean;
  displayName: string;
  arabicName: string;
}

/**
 * Automatically maps a verified Google account to either 'faris' or 'ali'.
 * Users NEVER pick their role from the client. Any third unauthorized Google
 * account is strictly rejected.
 */
export async function resolveAndBindMember(params: {
  uid: string;
  email: string;
  picture?: string | null;
}): Promise<ResolvedMember> {
  await ensureCampSeeded();

  const uid = params.uid;
  const email = normalizeEmail(params.email);
  if (!email) {
    const err = new Error('الحساب لا يحتوي على بريد إلكتروني موثّق.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  try {
    const env = getEnvAllowlist();
    const [configRow] = await db.select().from(campConfig).limit(1);
    const participants = await db.select().from(campParticipants);

    const farisRow = participants.find((p) => p.competitorKey === 'faris');
    const aliRow = participants.find((p) => p.competitorKey === 'ali');

    if (!farisRow || !aliRow) {
      throw new Error('بيانات المشاركين غير مكتملة في قاعدة البيانات.');
    }

    const effectiveFarisEmail = env.farisEmail ?? normalizeEmail(configRow?.farisEmailAllowlist);
    const effectiveAliEmail = env.aliEmail ?? normalizeEmail(configRow?.aliEmailAllowlist);

    const bindSlot = async (target: typeof farisRow, markAdmin: boolean): Promise<ResolvedMember> => {
      // Prevent hijacking a slot already claimed by another UID
      if (target.firebaseUid && target.firebaseUid !== uid) {
        const err = new Error('هذا الحساب مرتبط بمستخدم آخر بالفعل.');
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }

      const [updated] = await db
        .update(campParticipants)
        .set({
          firebaseUid: uid,
          email,
          avatarUrl: params.picture ?? target.avatarUrl,
          isAdmin: markAdmin || target.isAdmin,
          claimedAt: target.claimedAt ?? new Date(),
          lastSeenAt: new Date(),
        })
        .where(eq(campParticipants.id, target.id))
        .returning();

      if (markAdmin && configRow && !configRow.adminUid) {
        await db
          .update(campConfig)
          .set({ adminUid: uid, updatedAt: new Date() })
          .where(eq(campConfig.id, configRow.id));
      }

      const key = updated.competitorKey as CompetitorKey;
      const isAdmin =
        updated.isAdmin ||
        key === 'faris' ||
        (env.adminEmail !== null && env.adminEmail === email);

      return {
        uid,
        email,
        competitorKey: key,
        isAdmin,
        displayName: updated.displayName,
        arabicName: updated.arabicName,
      };
    };

    // 1. Existing bound Firebase UID always keeps its identity
    if (farisRow.firebaseUid === uid) {
      return bindSlot(farisRow, true);
    }
    if (aliRow.firebaseUid === uid) {
      return bindSlot(aliRow, env.adminEmail === email);
    }

    // 2. Explicit allowlist matching (env vars take precedence over DB settings)
    if (effectiveFarisEmail && email === effectiveFarisEmail) {
      return bindSlot(farisRow, true);
    }
    if (effectiveAliEmail && email === effectiveAliEmail) {
      return bindSlot(aliRow, env.adminEmail === email);
    }

    // 3. First-run bootstrap when allowlist emails are not configured yet:
    //    - First user to sign in claims 'faris' (Admin) and locks Faris's email.
    //    - Faris can then add Ali's Gmail from Settings so Ali maps automatically
    //      on his own device (and outsiders are blocked).
    if (!effectiveFarisEmail && !farisRow.firebaseUid) {
      if (configRow) {
        await db
          .update(campConfig)
          .set({
            farisEmailAllowlist: email,
            adminUid: uid,
            updatedAt: new Date(),
          })
          .where(eq(campConfig.id, configRow.id));
      }
      return bindSlot(farisRow, true);
    }

    // 4. Reject any other Google account strictly
    const forbidden = new Error(
      'هذا الحساب غير مصرح له بالدخول إلى هذا الكامب الخاص (مخصص لحساب فارس وحساب علي فقط).',
    );
    (forbidden as Error & { statusCode?: number }).statusCode = 403;
    throw forbidden;
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode === 403) {
      throw error;
    }
    wrapDbError('resolveAndBindMember', error);
  }
}

export function computeCurrentCampDay(startDateIso: string, totalDays: number): number {
  const startMs = Date.parse(`${startDateIso}T00:00:00Z`);
  const now = new Date();
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((todayUtcMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(totalDays, diffDays));
}

function computeCompetitorStats(
  competitorKey: CompetitorKey,
  displayName: string,
  arabicName: string,
  allDays: number[],
  tasks: StudyTaskDTO[],
  completions: Map<number, { bonusPoints: number; completedAt: string }>,
): CompetitorStatsDTO {
  const myTasks = tasks.filter((t) => t.competitorKey === competitorKey);

  const subjectBreakdown: CompetitorStatsDTO['subjectBreakdown'] = {
    physics: { total: 0, completed: 0, hours: 0, completedHours: 0 },
    history: { total: 0, completed: 0, hours: 0, completedHours: 0 },
    arabic: { total: 0, completed: 0, hours: 0, completedHours: 0 },
    english: { total: 0, completed: 0, hours: 0, completedHours: 0 },
    review: { total: 0, completed: 0, hours: 0, completedHours: 0 },
    activity: { total: 0, completed: 0, hours: 0, completedHours: 0 },
  };

  let totalTasks = 0;
  let completedTasks = 0;
  let totalHours = 0;
  let completedHours = 0;
  let taskPoints = 0;

  for (const task of myTasks) {
    totalTasks += 1;
    totalHours += task.durationHours;
    subjectBreakdown[task.subject].total += 1;
    subjectBreakdown[task.subject].hours += task.durationHours;
    if (task.isCompleted) {
      completedTasks += 1;
      completedHours += task.durationHours;
      taskPoints += task.points;
      subjectBreakdown[task.subject].completed += 1;
      subjectBreakdown[task.subject].completedHours += task.durationHours;
    }
  }

  const dayStatuses: DayStatusDTO[] = [];
  let unlockedDay = 1;
  let completedDays = 0;
  let dayBonusPoints = 0;
  let prevDayCompleted = true;
  let currentStreak = 0;
  let longestStreak = 0;
  let runningStreak = 0;

  for (const dayNum of allDays) {
    const dayTasks = myTasks.filter((t) => t.dayNumber === dayNum);
    const dayTotal = dayTasks.length;
    const dayDone = dayTasks.filter((t) => t.isCompleted).length;
    const dHours = dayTasks.reduce((acc, t) => acc + t.durationHours, 0);
    const dDoneHours = dayTasks
      .filter((t) => t.isCompleted)
      .reduce((acc, t) => acc + t.durationHours, 0);
    const isDayDone = dayTotal > 0 && dayDone === dayTotal;
    const compRecord = completions.get(dayNum);

    let status: DayStatusDTO['status'];
    if (dayNum === 1 || prevDayCompleted) {
      status = isDayDone ? 'completed' : 'unlocked';
      if (!isDayDone) {
        unlockedDay = dayNum;
      } else {
        unlockedDay = Math.min(allDays.length, dayNum + 1);
      }
    } else {
      status = 'locked';
    }

    if (isDayDone && (dayNum === 1 || prevDayCompleted)) {
      completedDays += 1;
      dayBonusPoints += compRecord?.bonusPoints ?? DAY_BONUS_POINTS;
      runningStreak += 1;
      longestStreak = Math.max(longestStreak, runningStreak);
    } else {
      runningStreak = 0;
    }

    dayStatuses.push({
      dayNumber: dayNum,
      totalTasks: dayTotal,
      completedTasks: dayDone,
      progressPercent: dayTotal > 0 ? Math.round((dayDone / dayTotal) * 100) : 0,
      status,
      completedAt: compRecord?.completedAt ?? null,
      totalHours: Math.round(dHours * 10) / 10,
      completedHours: Math.round(dDoneHours * 10) / 10,
    });

    prevDayCompleted = isDayDone && prevDayCompleted;
  }

  // Current consecutive streak from day 1 up to latest completed contiguous day
  for (const ds of dayStatuses) {
    if (ds.status === 'completed') currentStreak += 1;
    else break;
  }

  return {
    competitorKey,
    displayName,
    arabicName,
    totalTasks,
    completedTasks,
    remainingTasks: totalTasks - completedTasks,
    completionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    completedDays,
    unlockedDay,
    currentStreak,
    longestStreak,
    taskPoints,
    dayBonusPoints,
    totalPoints: taskPoints + dayBonusPoints,
    totalHours: Math.round(totalHours * 10) / 10,
    completedHours: Math.round(completedHours * 10) / 10,
    subjectBreakdown,
    days: dayStatuses,
  };
}

export async function getCampSnapshot(
  member: ResolvedMember,
  onlineMap: Record<CompetitorKey, boolean>,
): Promise<CampSnapshotDTO> {
  await ensureCampSeeded();

  try {
    const [configRow] = await db.select().from(campConfig).limit(1);
    const participantRows = await db.select().from(campParticipants);
    const dayRows = await db.select().from(campDays).orderBy(asc(campDays.dayNumber));
    const taskRows = await db
      .select()
      .from(studyTasks)
      .orderBy(asc(studyTasks.dayNumber), asc(studyTasks.sortOrder), asc(studyTasks.id));
    const completionRows = await db.select().from(dayCompletions);
    const activityRows = await db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
      .limit(40);

    const env = getEnvAllowlist();

    const farisRow = participantRows.find((p) => p.competitorKey === 'faris')!;
    const aliRow = participantRows.find((p) => p.competitorKey === 'ali')!;

    const toParticipantDto = (row: typeof farisRow): ParticipantDTO => ({
      competitorKey: row.competitorKey as CompetitorKey,
      displayName: row.displayName,
      arabicName: row.arabicName,
      email: row.email,
      avatarUrl: row.avatarUrl,
      isClaimed: Boolean(row.firebaseUid),
      isAdmin: row.isAdmin,
      isOnline: Boolean(onlineMap[row.competitorKey as CompetitorKey]),
      lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    });

    const tasksDto: StudyTaskDTO[] = taskRows.map((t) => ({
      id: t.id,
      competitorKey: t.competitorKey as CompetitorKey,
      dayNumber: t.dayNumber,
      subject: t.subject as SubjectKey,
      title: t.title,
      durationHours: t.durationHours,
      points: t.points,
      sortOrder: t.sortOrder,
      isCompleted: t.isCompleted,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    }));

    const farisCompMap = new Map<number, { bonusPoints: number; completedAt: string }>();
    const aliCompMap = new Map<number, { bonusPoints: number; completedAt: string }>();

    for (const c of completionRows) {
      const target = c.competitorKey === 'faris' ? farisCompMap : aliCompMap;
      target.set(c.dayNumber, {
        bonusPoints: c.bonusPoints,
        completedAt: c.completedAt.toISOString(),
      });
    }

    const dayNumbers = dayRows.map((d) => d.dayNumber);
    const farisStats = computeCompetitorStats(
      'faris',
      'FARIS',
      'فارس',
      dayNumbers,
      tasksDto,
      farisCompMap,
    );
    const aliStats = computeCompetitorStats(
      'ali',
      'ALI',
      'علي',
      dayNumbers,
      tasksDto,
      aliCompMap,
    );

    let leader: CompetitorKey | 'tie' = 'tie';
    if (farisStats.totalPoints > aliStats.totalPoints) leader = 'faris';
    else if (aliStats.totalPoints > farisStats.totalPoints) leader = 'ali';
    else if (farisStats.completionPercent > aliStats.completionPercent) leader = 'faris';
    else if (aliStats.completionPercent > farisStats.completionPercent) leader = 'ali';

    const activitiesDto: ActivityLogDTO[] = activityRows.map((a) => ({
      id: a.id,
      competitorKey: a.competitorKey as CompetitorKey,
      eventType: a.eventType as ActivityLogDTO['eventType'],
      dayNumber: a.dayNumber,
      taskTitle: a.taskTitle,
      messageAr: a.messageAr,
      pointsDelta: a.pointsDelta,
      createdAt: a.createdAt.toISOString(),
    }));

    return {
      me: member,
      config: {
        name: configRow?.name ?? '25 DAY STUDY CAMP | FARIS × ALI',
        startDate: configRow?.startDate ?? '2026-12-22',
        endDate: configRow?.endDate ?? '2027-01-15',
        totalDays: configRow?.totalDays ?? 25,
        currentCampDay: computeCurrentCampDay(
          configRow?.startDate ?? '2026-12-22',
          configRow?.totalDays ?? 25,
        ),
        farisEmailAllowlist: env.farisEmail ?? configRow?.farisEmailAllowlist ?? null,
        aliEmailAllowlist: env.aliEmail ?? configRow?.aliEmailAllowlist ?? null,
      },
      participants: {
        faris: toParticipantDto(farisRow),
        ali: toParticipantDto(aliRow),
      },
      days: dayRows.map((d) => ({
        dayNumber: d.dayNumber,
        dateIso: d.dateIso,
        weekdayAr: d.weekdayAr,
        dateLabelAr: d.dateLabelAr,
        isArabicOnly: d.isArabicOnly,
        arabicLabel: d.arabicLabel,
      })),
      tasks: tasksDto,
      dayCompletions: completionRows.map((c) => ({
        competitorKey: c.competitorKey as CompetitorKey,
        dayNumber: c.dayNumber,
        bonusPoints: c.bonusPoints,
        completedAt: c.completedAt.toISOString(),
      })),
      stats: {
        faris: farisStats,
        ali: aliStats,
      },
      leader,
      activities: activitiesDto,
    };
  } catch (error) {
    wrapDbError('getCampSnapshot', error);
  }
}

export interface ToggleTaskResult {
  task: StudyTaskDTO;
  dayJustCompleted: boolean;
  dayNumber: number;
  motivationalMessage: string;
  activity: ActivityLogDTO;
  dayActivity: ActivityLogDTO | null;
}

export async function toggleStudyTask(
  member: ResolvedMember,
  taskId: number,
  desiredState: boolean,
): Promise<ToggleTaskResult> {
  await ensureCampSeeded();

  try {
    const [task] = await db.select().from(studyTasks).where(eq(studyTasks.id, taskId)).limit(1);
    if (!task) {
      const err = new Error('المهمة غير موجودة.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    // Strict ownership enforcement: Faris can only edit Faris, Ali can only edit Ali.
    if (task.competitorKey !== member.competitorKey) {
      const err = new Error('غير مسموح لك بتعديل مهام أو تقدم الطرف الآخر.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    // Enforce independent sequential day unlocking on the server
    if (task.dayNumber > 1) {
      const prevDayTasks = await db
        .select({ isCompleted: studyTasks.isCompleted })
        .from(studyTasks)
        .where(
          and(
            eq(studyTasks.competitorKey, member.competitorKey),
            eq(studyTasks.dayNumber, task.dayNumber - 1),
          ),
        );
      const prevComplete =
        prevDayTasks.length > 0 && prevDayTasks.every((row) => row.isCompleted === true);
      if (!prevComplete) {
        const err = new Error(
          `لا يمكن تعديل اليوم ${task.dayNumber} قبل إتمام جميع مهام اليوم ${task.dayNumber - 1} بنسبة 100%.`,
        );
        (err as Error & { statusCode?: number }).statusCode = 409;
        throw err;
      }
    }

    // If unchecking a task, verify later days have no completed tasks so progression stays consistent
    if (!desiredState && task.isCompleted) {
      const laterCompleted = await db
        .select({ dayNumber: studyTasks.dayNumber })
        .from(studyTasks)
        .where(
          and(
            eq(studyTasks.competitorKey, member.competitorKey),
            gte(studyTasks.dayNumber, task.dayNumber + 1),
            eq(studyTasks.isCompleted, true),
          ),
        )
        .limit(1);

      if (laterCompleted.length > 0) {
        const err = new Error(
          `لا يمكن إلغاء هذه المهمة لأن هناك مهام مكتملة في اليوم ${laterCompleted[0].dayNumber}. ألغِ الأيام التالية أولًا.`,
        );
        (err as Error & { statusCode?: number }).statusCode = 409;
        throw err;
      }
    }

    const now = new Date();
    const [updated] = await db
      .update(studyTasks)
      .set({
        isCompleted: desiredState,
        completedAt: desiredState ? now : null,
        completedByUid: desiredState ? member.uid : null,
        updatedAt: now,
      })
      .where(eq(studyTasks.id, taskId))
      .returning();

    const dayTasks = await db
      .select()
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.competitorKey, member.competitorKey),
          eq(studyTasks.dayNumber, task.dayNumber),
        ),
      );

    const allDayDone = dayTasks.length > 0 && dayTasks.every((t) => t.isCompleted);

    const [existingComp] = await db
      .select()
      .from(dayCompletions)
      .where(
        and(
          eq(dayCompletions.competitorKey, member.competitorKey),
          eq(dayCompletions.dayNumber, task.dayNumber),
        ),
      )
      .limit(1);

    let dayJustCompleted = false;
    let dayActivity: ActivityLogDTO | null = null;

    if (allDayDone && !existingComp) {
      await db
        .insert(dayCompletions)
        .values({
          competitorKey: member.competitorKey,
          dayNumber: task.dayNumber,
          bonusPoints: DAY_BONUS_POINTS,
          completedAt: now,
        })
        .onConflictDoNothing();
      dayJustCompleted = true;

      const [dayLog] = await db
        .insert(activityLogs)
        .values({
          competitorKey: member.competitorKey,
          eventType: 'day_completed',
          dayNumber: task.dayNumber,
          taskTitle: `اليوم ${task.dayNumber}`,
          messageAr: `أتمّ ${member.arabicName} اليوم ${task.dayNumber} بنسبة 100% وحصل على +${DAY_BONUS_POINTS} نقطة!`,
          pointsDelta: DAY_BONUS_POINTS,
        })
        .returning();

      dayActivity = {
        id: dayLog.id,
        competitorKey: dayLog.competitorKey as CompetitorKey,
        eventType: 'day_completed',
        dayNumber: dayLog.dayNumber,
        taskTitle: dayLog.taskTitle,
        messageAr: dayLog.messageAr,
        pointsDelta: dayLog.pointsDelta,
        createdAt: dayLog.createdAt.toISOString(),
      };
    } else if (!allDayDone && existingComp) {
      await db.delete(dayCompletions).where(eq(dayCompletions.id, existingComp.id));
    }

    const messageAr = desiredState
      ? `أنجز ${member.arabicName}: ${updated.title} (اليوم ${updated.dayNumber})`
      : `ألغى ${member.arabicName} تحديد: ${updated.title} (اليوم ${updated.dayNumber})`;

    const [actRow] = await db
      .insert(activityLogs)
      .values({
        competitorKey: member.competitorKey,
        eventType: desiredState ? 'task_completed' : 'task_unchecked',
        dayNumber: updated.dayNumber,
        taskTitle: updated.title,
        messageAr,
        pointsDelta: desiredState ? updated.points : -updated.points,
      })
      .returning();

    return {
      task: {
        id: updated.id,
        competitorKey: updated.competitorKey as CompetitorKey,
        dayNumber: updated.dayNumber,
        subject: updated.subject as SubjectKey,
        title: updated.title,
        durationHours: updated.durationHours,
        points: updated.points,
        sortOrder: updated.sortOrder,
        isCompleted: updated.isCompleted,
        completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
      },
      dayJustCompleted,
      dayNumber: updated.dayNumber,
      motivationalMessage: getArabicMotivationalMessage(
        dayJustCompleted ? 'day' : 'task',
        member.competitorKey,
        updated.dayNumber,
      ),
      activity: {
        id: actRow.id,
        competitorKey: actRow.competitorKey as CompetitorKey,
        eventType: actRow.eventType as ActivityLogDTO['eventType'],
        dayNumber: actRow.dayNumber,
        taskTitle: actRow.taskTitle,
        messageAr: actRow.messageAr,
        pointsDelta: actRow.pointsDelta,
        createdAt: actRow.createdAt.toISOString(),
      },
      dayActivity,
    };
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode) {
      throw error;
    }
    wrapDbError('toggleStudyTask', error);
  }
}

export async function updateTaskDetails(
  member: ResolvedMember,
  taskId: number,
  input: { title: string; durationHours: number; subject: SubjectKey; dayNumber: number },
) {
  await ensureCampSeeded();

  try {
    const [task] = await db.select().from(studyTasks).where(eq(studyTasks.id, taskId)).limit(1);
    if (!task) {
      const err = new Error('المهمة غير موجودة.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    // Admin can adjust any schedule; non-admin can only edit their own schedule
    if (!member.isAdmin && task.competitorKey !== member.competitorKey) {
      const err = new Error('تعديل جدول الطرف الآخر متاح لمدير الكامب فقط.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const [dayInfo] = await db
      .select()
      .from(campDays)
      .where(eq(campDays.dayNumber, input.dayNumber))
      .limit(1);

    if (!dayInfo) {
      const err = new Error('رقم اليوم غير صالح.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    if (dayInfo.isArabicOnly && input.subject !== 'arabic' && input.subject !== 'activity') {
      const err = new Error(
        `اليوم ${dayInfo.dayNumber} (${dayInfo.weekdayAr} ${dayInfo.dateLabelAr}) مخصص لمادة العربي أو الأنشطة الإضافية فقط.`,
      );
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const newPoints = calculateTaskPoints(input.durationHours);
    const [updated] = await db
      .update(studyTasks)
      .set({
        title: input.title.trim(),
        durationHours: input.durationHours,
        subject: input.subject,
        dayNumber: input.dayNumber,
        points: newPoints,
        updatedAt: new Date(),
      })
      .where(eq(studyTasks.id, taskId))
      .returning();

    await db.insert(activityLogs).values({
      competitorKey: task.competitorKey,
      eventType: 'schedule_updated',
      dayNumber: updated.dayNumber,
      taskTitle: updated.title,
      messageAr: `قام ${member.arabicName} بتحديث المهمة: ${updated.title}`,
      pointsDelta: 0,
    });

    return updated;
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode) {
      throw error;
    }
    wrapDbError('updateTaskDetails', error);
  }
}

export async function createScheduleTask(
  member: ResolvedMember,
  input: {
    competitorKey: CompetitorKey;
    dayNumber: number;
    subject: SubjectKey;
    title: string;
    durationHours: number;
  },
) {
  await ensureCampSeeded();

  try {
    if (!member.isAdmin && input.competitorKey !== member.competitorKey) {
      const err = new Error('إضافة مهام للطرف الآخر متاحة لمدير الكامب فقط.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const [dayInfo] = await db
      .select()
      .from(campDays)
      .where(eq(campDays.dayNumber, input.dayNumber))
      .limit(1);

    if (!dayInfo) {
      const err = new Error('رقم اليوم غير صالح.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    if (dayInfo.isArabicOnly && input.subject !== 'arabic' && input.subject !== 'activity') {
      const err = new Error(
        `اليوم ${dayInfo.dayNumber} (${dayInfo.weekdayAr} ${dayInfo.dateLabelAr}) مخصص لمادة العربي أو الأنشطة الإضافية فقط.`,
      );
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const existing = await db
      .select({ maxSort: sql<number>`coalesce(max(sort_order), 0)::int` })
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.competitorKey, input.competitorKey),
          eq(studyTasks.dayNumber, input.dayNumber),
        ),
      );

    const [created] = await db
      .insert(studyTasks)
      .values({
        competitorKey: input.competitorKey,
        dayNumber: input.dayNumber,
        subject: input.subject,
        title: input.title.trim(),
        durationHours: input.durationHours,
        points: calculateTaskPoints(input.durationHours),
        sortOrder: (existing[0]?.maxSort ?? 0) + 1,
      })
      .returning();

    // If that day was marked completed previously, remove completion since a new incomplete task was added
    await db
      .delete(dayCompletions)
      .where(
        and(
          eq(dayCompletions.competitorKey, input.competitorKey),
          eq(dayCompletions.dayNumber, input.dayNumber),
        ),
      );

    await db.insert(activityLogs).values({
      competitorKey: input.competitorKey,
      eventType: 'schedule_updated',
      dayNumber: created.dayNumber,
      taskTitle: created.title,
      messageAr: `أضاف ${member.arabicName} مهمة جديدة لليوم ${created.dayNumber}: ${created.title}`,
      pointsDelta: 0,
    });

    return created;
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode) {
      throw error;
    }
    wrapDbError('createScheduleTask', error);
  }
}

export async function deleteScheduleTask(member: ResolvedMember, taskId: number) {
  await ensureCampSeeded();

  try {
    const [task] = await db.select().from(studyTasks).where(eq(studyTasks.id, taskId)).limit(1);
    if (!task) {
      const err = new Error('المهمة غير موجودة.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (!member.isAdmin && task.competitorKey !== member.competitorKey) {
      const err = new Error('حذف مهام الطرف الآخر متاح لمدير الكامب فقط.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const dayTasks = await db
      .select()
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.competitorKey, task.competitorKey),
          eq(studyTasks.dayNumber, task.dayNumber),
        ),
      );

    if (dayTasks.length <= 1) {
      const err = new Error('يجب أن يحتوي كل يوم على مهمة واحدة على الأقل.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    await db.delete(studyTasks).where(eq(studyTasks.id, taskId));

    await db.insert(activityLogs).values({
      competitorKey: task.competitorKey,
      eventType: 'schedule_updated',
      dayNumber: task.dayNumber,
      taskTitle: task.title,
      messageAr: `حذف ${member.arabicName} المهمة: ${task.title} (اليوم ${task.dayNumber})`,
      pointsDelta: 0,
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode) {
      throw error;
    }
    wrapDbError('deleteScheduleTask', error);
  }
}

export async function updateAllowlistEmails(
  member: ResolvedMember,
  input: { farisEmail?: string | null; aliEmail?: string | null },
) {
  if (!member.isAdmin) {
    const err = new Error('تعديل حسابات Google المصرح لها متاح لمدير الكامب فقط.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  await ensureCampSeeded();

  try {
    const [configRow] = await db.select().from(campConfig).limit(1);
    if (!configRow) {
      throw new Error('إعدادات الكامب غير موجودة.');
    }

    const nextFaris =
      input.farisEmail !== undefined
        ? normalizeEmail(input.farisEmail)
        : configRow.farisEmailAllowlist;
    const nextAli =
      input.aliEmail !== undefined ? normalizeEmail(input.aliEmail) : configRow.aliEmailAllowlist;

    if (nextFaris && nextAli && nextFaris === nextAli) {
      const err = new Error('يجب أن يكون بريد فارس مختلفًا عن بريد علي.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    const [updated] = await db
      .update(campConfig)
      .set({
        farisEmailAllowlist: nextFaris,
        aliEmailAllowlist: nextAli,
        updatedAt: new Date(),
      })
      .where(eq(campConfig.id, configRow.id))
      .returning();

    // If Ali's email changed and Ali wasn't bound to this email yet, clear stale UID so the new Gmail binds cleanly
    if (input.aliEmail !== undefined && nextAli) {
      const [aliRow] = await db
        .select()
        .from(campParticipants)
        .where(eq(campParticipants.competitorKey, 'ali'))
        .limit(1);
      if (aliRow && normalizeEmail(aliRow.email) !== nextAli) {
        await db
          .update(campParticipants)
          .set({ firebaseUid: null, email: null, claimedAt: null })
          .where(eq(campParticipants.id, aliRow.id));
      }
    }

    return updated;
  } catch (error) {
    if (error instanceof Error && (error as Error & { statusCode?: number }).statusCode) {
      throw error;
    }
    wrapDbError('updateAllowlistEmails', error);
  }
}
