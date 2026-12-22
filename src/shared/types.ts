export type CompetitorKey = 'faris' | 'ali';

export type SubjectKey = 'physics' | 'history' | 'arabic' | 'english' | 'review' | 'activity';

export interface CampDayDTO {
  dayNumber: number;
  dateIso: string;
  weekdayAr: string;
  dateLabelAr: string;
  isArabicOnly: boolean;
  arabicLabel: string | null;
}

export interface StudyTaskDTO {
  id: number;
  competitorKey: CompetitorKey;
  dayNumber: number;
  subject: SubjectKey;
  title: string;
  durationHours: number;
  points: number;
  sortOrder: number;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface DayCompletionDTO {
  competitorKey: CompetitorKey;
  dayNumber: number;
  bonusPoints: number;
  completedAt: string;
}

export interface ParticipantDTO {
  competitorKey: CompetitorKey;
  displayName: string;
  arabicName: string;
  email: string | null;
  avatarUrl: string | null;
  isClaimed: boolean;
  isAdmin: boolean;
  isOnline: boolean;
  lastSeenAt: string | null;
}

export interface DayStatusDTO {
  dayNumber: number;
  totalTasks: number;
  completedTasks: number;
  progressPercent: number;
  status: 'locked' | 'unlocked' | 'completed';
  completedAt: string | null;
  totalHours: number;
  completedHours: number;
}

export interface CompetitorStatsDTO {
  competitorKey: CompetitorKey;
  displayName: string;
  arabicName: string;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  completionPercent: number;
  completedDays: number;
  unlockedDay: number;
  currentStreak: number;
  longestStreak: number;
  taskPoints: number;
  dayBonusPoints: number;
  totalPoints: number;
  totalHours: number;
  completedHours: number;
  subjectBreakdown: Record<
    SubjectKey,
    { total: number; completed: number; hours: number; completedHours: number }
  >;
  days: DayStatusDTO[];
}

export interface ActivityLogDTO {
  id: number;
  competitorKey: CompetitorKey;
  eventType: 'task_completed' | 'task_unchecked' | 'day_completed' | 'schedule_updated';
  dayNumber: number | null;
  taskTitle: string | null;
  messageAr: string;
  pointsDelta: number;
  createdAt: string;
}

export interface CampConfigDTO {
  name: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  currentCampDay: number;
  farisEmailAllowlist: string | null;
  aliEmailAllowlist: string | null;
}

export interface CampSnapshotDTO {
  me: {
    uid: string;
    email: string;
    competitorKey: CompetitorKey;
    isAdmin: boolean;
    displayName: string;
    arabicName: string;
  };
  config: CampConfigDTO;
  participants: Record<CompetitorKey, ParticipantDTO>;
  days: CampDayDTO[];
  tasks: StudyTaskDTO[];
  dayCompletions: DayCompletionDTO[];
  stats: Record<CompetitorKey, CompetitorStatsDTO>;
  leader: CompetitorKey | 'tie';
  activities: ActivityLogDTO[];
}

export interface WsServerEvent {
  type:
    | 'auth:ok'
    | 'auth:error'
    | 'presence:update'
    | 'state:refresh'
    | 'task:updated'
    | 'day:completed'
    | 'schedule:updated'
    | 'activity:created';
  competitorKey?: CompetitorKey;
  dayNumber?: number;
  taskTitle?: string;
  messageAr?: string;
  online?: Record<CompetitorKey, boolean>;
  activity?: ActivityLogDTO;
  pointsDelta?: number;
  error?: string;
}

export const SUBJECT_LABELS: Record<SubjectKey, string> = {
  physics: 'الفيزياء',
  history: 'التاريخ',
  arabic: 'العربي',
  english: 'الإنجليزي',
  review: 'مراجعة عامة',
  activity: 'نشاط إضافي',
};

export const DAILY_MOTIVATIONS: string[] = [
  'كل ساعة تركيز اليوم تختصر عليك أسبوعًا من الضغط لاحقًا.',
  'الثبات أقوى من الحماس المؤقت — أنجز اليوم بهدوء وثقة.',
  'المنافسة الحقيقية مع نسختك أمس، والأفضل دائمًا ما يأتي بالاستمرار.',
  'ابدأ بالمهمة الأصعب أولًا وسيصبح باقي اليوم أخف بكثير.',
  'خطوة صغيرة يوميًا لمدة 25 يومًا تصنع فرقًا ضخمًا في النتيجة.',
  'لا تنتظر الظروف المثالية — ابدأ الآن والزخم سيأتيك مع الإنجاز.',
];

export const DAY_BONUS_POINTS = 100;

export function calculateTaskPoints(durationHours: number): number {
  const safeHours = Math.max(0.5, Math.min(12, durationHours));
  return Math.max(40, Math.round((safeHours * 25) / 5) * 5);
}

export function getArabicMotivationalMessage(
  type: 'task' | 'day',
  competitor: CompetitorKey,
  dayNumber?: number,
): string {
  const name = competitor === 'faris' ? 'فارس' : 'علي';
  if (type === 'day') {
    const dayMessages = [
      `أداء بطولي يا ${name}! أنهيت اليوم ${dayNumber ?? ''} بالكامل وفتحت اليوم التالي.`,
      `إنجاز كامل لليوم ${dayNumber ?? ''}! +${DAY_BONUS_POINTS} نقطة إضافية لـ ${name}.`,
      `استمر على هذا الزخم يا ${name}، يوم ${dayNumber ?? ''} اكتمل بنسبة 100%.`,
    ];
    return dayMessages[(dayNumber ?? 1) % dayMessages.length];
  }
  const taskMessages = [
    `خطوة ممتازة يا ${name}! مهمة أخرى أُنجزت.`,
    `تركيز عالٍ يا ${name}، استمر في التقدم.`,
    `ممتاز! تم حفظ الإنجاز فورًا في الكامب.`,
  ];
  return taskMessages[Math.floor(Date.now() / 1000) % taskMessages.length];
}
