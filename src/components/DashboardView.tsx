import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Flame,
  Quote,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  DAILY_MOTIVATIONS,
  SUBJECT_LABELS,
  type CampSnapshotDTO,
  type CompetitorKey,
  type CompetitorStatsDTO,
  type SubjectKey,
} from '../shared/types';
import {
  CompetitorCrest,
  HERO_IMAGE_PATH,
  SUBJECT_BAR_CLASS,
  SUBJECT_COLOR_CLASS,
  SubjectIcon,
  formatTimeAgoAr,
} from './SubjectMeta';

interface DashboardViewProps {
  snapshot: CampSnapshotDTO;
  syncStatus: 'online' | 'syncing' | 'reconnecting';
  onOpenSchedule: (competitor: CompetitorKey, dayNumber?: number) => void;
  onOpenActivity: () => void;
}

const SUBJECT_ORDER: SubjectKey[] = ['physics', 'history', 'arabic', 'english', 'review', 'activity'];

function CircularProgressRing({
  percent,
  color,
}: {
  percent: number;
  color: 'blue' | 'violet';
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;
  const stroke = color === 'blue' ? '#3B82F6' : '#8B5CF6';

  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="rgba(51,65,85,0.45)"
          strokeWidth="5"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="font-mono-num text-xs font-bold text-white absolute">{clamped}%</span>
    </div>
  );
}

function DualCampChart({
  snapshot,
  onOpenSchedule,
}: {
  snapshot: CampSnapshotDTO;
  onOpenSchedule: (competitor: CompetitorKey, dayNumber: number) => void;
}) {
  const farisDays = snapshot.stats.faris.days;
  const aliDays = snapshot.stats.ali.days;
  const w = 600;
  const h = 150;
  const padX = 16;
  const padY = 16;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const toPoints = (days: CompetitorStatsDTO['days']) =>
    days
      .map((d, i) => {
        const x = padX + (i / Math.max(1, days.length - 1)) * innerW;
        const y = padY + innerH - (d.progressPercent / 100) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const farisPts = toPoints(farisDays);
  const aliPts = toPoints(aliDays);

  return (
    <section className="rounded-xl border border-slate-800 bg-[#11151E]/82 backdrop-blur-md p-6 space-y-6 animate-camp-enter-delay-1">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">خريطة التقدم والمنافسة (25 يومًا)</h2>
          <p className="text-xs text-slate-400 mt-1">
            اضغط على أي يوم في الخريطة للانتقال إليه مباشرة ومقارنة تقدمك مع الطرف الآخر.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-blue-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />
            فارس
          </span>
          <span className="inline-flex items-center gap-1.5 text-violet-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-violet-500 inline-block" />
            علي
          </span>
        </div>
      </div>

      {/* Smooth SVG Comparison Line Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-36 sm:h-40 min-w-[460px]"
          role="img"
          aria-label="رسم بياني لمقارنة نسبة إنجاز فارس وعلي يومًا بيوم"
        >
          {[0, 25, 50, 75, 100].map((level) => {
            const y = padY + innerH - (level / 100) * innerH;
            return (
              <line
                key={level}
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="rgba(51,65,85,0.35)"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={farisPts}
          />
          <polyline
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={aliPts}
          />
          {farisDays.map((d, i) => {
            const x = padX + (i / Math.max(1, farisDays.length - 1)) * innerW;
            const y = padY + innerH - (d.progressPercent / 100) * innerH;
            return (
              <circle
                key={`f-${d.dayNumber}`}
                cx={x}
                cy={y}
                r={d.progressPercent > 0 ? 3.5 : 2}
                fill={d.status === 'completed' ? '#10B981' : '#3B82F6'}
                opacity={d.status === 'locked' ? 0.35 : 1}
              />
            );
          })}
          {aliDays.map((d, i) => {
            const x = padX + (i / Math.max(1, aliDays.length - 1)) * innerW;
            const y = padY + innerH - (d.progressPercent / 100) * innerH;
            return (
              <circle
                key={`a-${d.dayNumber}`}
                cx={x}
                cy={y}
                r={d.progressPercent > 0 ? 3.5 : 2}
                fill={d.status === 'completed' ? '#10B981' : '#8B5CF6'}
                opacity={d.status === 'locked' ? 0.35 : 1}
              />
            );
          })}
        </svg>
      </div>

      {/* Interactive 25-Day Dual Cell Grid */}
      <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
        {(['faris', 'ali'] as const).map((key) => {
          const days = snapshot.stats[key].days;
          const activeColor = key === 'faris' ? 'bg-blue-500/80' : 'bg-violet-500/80';
          return (
            <div key={key} className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-300 w-10 shrink-0">
                {key === 'faris' ? 'فارس' : 'علي'}
              </span>
              <div className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-1 flex-1 min-w-[320px]">
                {days.map((d) => {
                  const bg =
                    d.status === 'completed'
                      ? 'bg-emerald-500'
                      : d.status === 'unlocked'
                        ? d.progressPercent > 0
                          ? activeColor
                          : 'bg-slate-600/80'
                        : 'bg-slate-800/70';
                  return (
                    <button
                      key={d.dayNumber}
                      type="button"
                      onClick={() => onOpenSchedule(key, d.dayNumber)}
                      title={`اليوم ${d.dayNumber} — ${d.progressPercent}% (${d.completedTasks}/${d.totalTasks})`}
                      className={`h-6 rounded-[4px] ${bg} hover:opacity-85 hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center`}
                    >
                      <span className="font-mono-num text-[9px] text-white/90 hidden sm:inline">
                        {d.dayNumber}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CompetitorPanel({
  stats,
  isOnline,
  isLeader,
  isMe,
  accentColor,
  onOpen,
}: {
  stats: CompetitorStatsDTO;
  isOnline: boolean;
  isLeader: boolean;
  isMe: boolean;
  accentColor: 'blue' | 'violet';
  onOpen: () => void;
}) {
  const barBg = accentColor === 'blue' ? 'bg-blue-500' : 'bg-violet-500';
  const textAccent = accentColor === 'blue' ? 'text-blue-400' : 'text-violet-400';
  const btnHover =
    accentColor === 'blue'
      ? 'bg-blue-600/15 hover:bg-blue-600/25 text-blue-300 border-blue-500/30'
      : 'bg-violet-600/15 hover:bg-violet-600/25 text-violet-300 border-violet-500/30';

  return (
    <div className="rounded-xl border border-slate-800 bg-[#11151E]/82 backdrop-blur-md hover:border-slate-700 transition-colors p-6 flex flex-col justify-between gap-6">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <CompetitorCrest competitor={stats.competitorKey} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span dir="ltr" className="font-display font-bold text-lg text-white">
                  {stats.displayName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{stats.arabicName}</span>
                {isMe && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={textAccent}>حسابك</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Wifi className="w-3 h-3" />
                    متصل الآن
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <WifiOff className="w-3 h-3" />
                    غير متصل
                  </span>
                )}
                {isLeader && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-amber-400 font-semibold animate-float-gentle">
                      <Trophy className="w-3 h-3" />
                      المتصدر
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-left">
              <p className="font-mono-num text-xl font-bold text-white leading-none">
                {stats.totalPoints.toLocaleString('en-US')}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">نقطة</p>
            </div>
            <CircularProgressRing percent={stats.completionPercent} color={accentColor} />
          </div>
        </div>

        {/* Main Animated Completion Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold">نسبة إنجاز الكامب</span>
            <span className="font-mono-num font-bold text-white">{stats.completionPercent}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
            <div
              className={`h-full rounded-full ${barBg} progress-shimmer transition-all duration-700 ease-out`}
              style={{ width: `${Math.max(2, stats.completionPercent)}%` }}
            />
          </div>
        </div>

        {/* Compact Key Stats Row */}
        <div className="grid grid-cols-4 gap-3 py-4 border-y border-slate-800/80 text-center">
          <div>
            <p className="font-mono-num text-lg font-bold text-white">
              {stats.completedDays}
              <span className="text-xs text-slate-500">/25</span>
            </p>
            <p className="text-xs text-slate-400 mt-0.5">الأيام</p>
          </div>
          <div>
            <p className="font-mono-num text-lg font-bold text-white">{stats.completedTasks}</p>
            <p className="text-xs text-slate-400 mt-0.5">منجزة</p>
          </div>
          <div>
            <p className="font-mono-num text-lg font-bold text-slate-300">{stats.remainingTasks}</p>
            <p className="text-xs text-slate-400 mt-0.5">متبقية</p>
          </div>
          <div>
            <p className="font-mono-num text-lg font-bold text-amber-400 inline-flex items-center gap-1 justify-center">
              <Flame className="w-3.5 h-3.5" />
              {stats.currentStreak}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">Streak</p>
          </div>
        </div>

        {/* Subject Breakdown */}
        <div className="space-y-3">
          {SUBJECT_ORDER.filter((s) => stats.subjectBreakdown[s].total > 0).map((subject) => {
            const b = stats.subjectBreakdown[subject];
            const pct = b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0;
            return (
              <div key={subject} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-200">
                    <SubjectIcon
                      subject={subject}
                      className={`w-3.5 h-3.5 ${SUBJECT_COLOR_CLASS[subject]}`}
                    />
                    {SUBJECT_LABELS[subject]}
                  </span>
                  <span className="font-mono-num text-slate-400">
                    {b.completed}/{b.total} · {pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${SUBJECT_BAR_CLASS[subject]} transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-4">
        <div className="text-xs text-slate-400">
          <span>اليوم المفتوح حاليًا: </span>
          <span className="font-mono-num font-bold text-white">اليوم {stats.unlockedDay}</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono-num">
            {stats.completedHours}/{stats.totalHours} س
          </span>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer hover:-translate-x-0.5 ${btnHover}`}
        >
          <span>{isMe ? 'مواصلة جدولي' : 'مشاهدة الجدول'}</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function DashboardView({
  snapshot,
  syncStatus,
  onOpenSchedule,
  onOpenActivity,
}: DashboardViewProps) {
  const faris = snapshot.stats.faris;
  const ali = snapshot.stats.ali;
  const totalHeadToHead = faris.totalPoints + ali.totalPoints;
  const farisShare =
    totalHeadToHead > 0 ? Math.round((faris.totalPoints / totalHeadToHead) * 100) : 50;
  const aliShare = 100 - farisShare;

  const todayStr = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const arabicDays = snapshot.days.filter((d) => d.isArabicOnly);
  const recentActivities = snapshot.activities.slice(0, 6);

  const leaderLabel =
    snapshot.leader === 'faris'
      ? 'فارس متصدر حاليًا'
      : snapshot.leader === 'ali'
        ? 'علي متصدر حاليًا'
        : 'تعادل في الصدارة — من يسبق اليوم؟';

  const pointDiff = Math.abs(faris.totalPoints - ali.totalPoints);
  const motivation =
    DAILY_MOTIVATIONS[(snapshot.config.currentCampDay - 1) % DAILY_MOTIVATIONS.length];

  return (
    <div className="space-y-8">
      {/* Arena Hero Banner */}
      <section className="relative rounded-xl border border-slate-800 overflow-hidden bg-[#11151E]/82 backdrop-blur-md animate-camp-enter">
        <img
          src={HERO_IMAGE_PATH}
          alt="خلفية الكامب"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-[50%_22%] opacity-40 pointer-events-none"
        />
        <div className="relative p-6 sm:p-8 bg-gradient-to-l from-[#090B10]/85 via-[#0F141F]/78 to-[#090B10]/70 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                <span>{todayStr}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-white">
                  اليوم {snapshot.config.currentCampDay} من {snapshot.config.totalDays}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {syncStatus === 'online'
                    ? 'Online'
                    : syncStatus === 'syncing'
                      ? 'Syncing'
                      : 'إعادة الاتصال'}
                </span>
              </div>
              <h1
                dir="ltr"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white text-right"
              >
                25 DAY STUDY CAMP <span className="text-slate-500 font-normal">|</span>{' '}
                <span className="text-blue-400">FARIS</span>{' '}
                <span className="text-slate-500">×</span>{' '}
                <span className="text-violet-400">ALI</span>
              </h1>
            </div>

            <div className="text-left">
              <p className="text-xs text-slate-400">حالة المنافسة</p>
              <p className="text-sm font-bold text-amber-400 mt-0.5 inline-flex items-center gap-1.5">
                <Trophy className="w-4 h-4 animate-float-gentle" />
                <span>{leaderLabel}</span>
                {pointDiff > 0 && (
                  <span dir="ltr" className="font-mono-num text-xs text-slate-300">
                    (+{pointDiff} pts)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Encouraging Daily Quote */}
          <div className="flex items-start gap-2.5 text-sm text-slate-200/95 bg-slate-900/55 border border-slate-800/80 rounded-lg px-4 py-3">
            <Quote className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{motivation}</p>
          </div>

          {/* Direct Head-to-Head Comparison Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-blue-400 font-mono-num">
                FARIS · {faris.completionPercent}% ({faris.totalPoints} pts)
              </span>
              <span className="text-violet-400 font-mono-num">
                ALI · {ali.completionPercent}% ({ali.totalPoints} pts)
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-slate-900 overflow-hidden flex border border-slate-800">
              <div
                className="h-full bg-blue-500 progress-shimmer transition-all duration-700"
                style={{ width: `${farisShare}%` }}
              />
              <div
                className="h-full bg-violet-500 progress-shimmer transition-all duration-700"
                style={{ width: `${aliShare}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Head-to-Head Competitor Cards */}
      <section className="grid lg:grid-cols-2 gap-6 items-stretch animate-camp-enter-delay-1">
        <CompetitorPanel
          stats={faris}
          isOnline={snapshot.participants.faris.isOnline}
          isLeader={snapshot.leader === 'faris'}
          isMe={snapshot.me.competitorKey === 'faris'}
          accentColor="blue"
          onOpen={() => onOpenSchedule('faris', faris.unlockedDay)}
        />
        <CompetitorPanel
          stats={ali}
          isOnline={snapshot.participants.ali.isOnline}
          isLeader={snapshot.leader === 'ali'}
          isMe={snapshot.me.competitorKey === 'ali'}
          accentColor="violet"
          onOpen={() => onOpenSchedule('ali', ali.unlockedDay)}
        />
      </section>

      {/* Interactive Dual 25-Day Chart & Heatmap */}
      <DualCampChart snapshot={snapshot} onOpenSchedule={onOpenSchedule} />

      {/* Fixed Arabic 4x1 Days + Review Days + Recent Activity */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch animate-camp-enter-delay-2">
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#11151E]/82 backdrop-blur-md p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-white">أيام العربي والمراجعة الثابتة</h2>
            <p className="text-xs text-slate-400 mt-1">
              خطة العربي الموحّدة (4×1) ويومي المراجعة العامة (المنتصف والنهاية).
            </p>
          </div>
          <div className="divide-y divide-slate-800/80">
            {[
              ...arabicDays.map((d) => ({ ...d, kind: 'arabic' as const })),
              ...snapshot.days
                .filter((d) => d.dayNumber === 13 || d.dayNumber === 25)
                .map((d) => ({ ...d, kind: 'review' as const })),
            ]
              .sort((a, b) => a.dayNumber - b.dayNumber)
              .map((day) => {
                const fDay = faris.days.find((d) => d.dayNumber === day.dayNumber);
                const aDay = ali.days.find((d) => d.dayNumber === day.dayNumber);
                return (
                  <div
                    key={day.dayNumber}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSchedule(snapshot.me.competitorKey, day.dayNumber)}
                      className="text-right hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-slate-100">
                        {day.weekdayAr} {day.dateLabelAr}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        اليوم {day.dayNumber} ·{' '}
                        <span className={day.kind === 'arabic' ? 'text-emerald-400' : 'text-amber-400'}>
                          {day.kind === 'arabic' ? 'عربي 4×1' : day.dayNumber === 13 ? 'مراجعة المنتصف' : 'المراجعة النهائية'}
                        </span>
                      </p>
                    </button>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          fDay?.status === 'completed' ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        فارس
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          aDay?.status === 'completed' ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        علي
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#11151E]/82 backdrop-blur-md p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">آخر التحديثات اللحظية</h2>
                <p className="text-xs text-slate-400 mt-1">
                  تظهر إنجازات الطرفين فورًا دون تحديث الصفحة.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenActivity}
                className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap cursor-pointer"
              >
                عرض السجل كاملًا
              </button>
            </div>

            {recentActivities.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg space-y-2">
                <p className="text-slate-200 font-semibold">البداية القوية تصنع الفارق!</p>
                <p className="text-xs text-slate-400">
                  افتح جدولك وأنجز أول مهمة من اليوم 1 لبدء السباق المباشر.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-slate-100 truncate">{act.messageAr}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatTimeAgoAr(act.createdAt)}
                      </p>
                    </div>
                    {act.pointsDelta !== 0 && (
                      <span
                        dir="ltr"
                        className={`font-mono-num text-xs font-bold shrink-0 ${
                          act.pointsDelta > 0 ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {act.pointsDelta > 0 ? `+${act.pointsDelta}` : act.pointsDelta}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
