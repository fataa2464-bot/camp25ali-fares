import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  BookOpen,
  Trophy,
  Unlock,
  ArrowLeft,
  Edit2,
  Trash2,
  Plus,
  X,
  Save,
  Target,
} from 'lucide-react';
import {
  SUBJECT_LABELS,
  type CampSnapshotDTO,
  type CompetitorKey,
  type StudyTaskDTO,
  type SubjectKey,
} from '../shared/types';
import { authFetch } from '../lib/firebase';
import {
  CompetitorCrest,
  SUBJECT_COLOR_CLASS,
  SubjectIcon,
  formatTimestampAr,
} from './SubjectMeta';

interface ScheduleViewProps {
  snapshot: CampSnapshotDTO;
  competitor: CompetitorKey;
  selectedDay: number;
  togglingTaskId: number | null;
  onSelectDay: (dayNumber: number) => void;
  onToggleTask: (task: StudyTaskDTO) => void;
  onSnapshotUpdate: (next: CampSnapshotDTO) => void;
  onNotify: (tone: 'success' | 'error', title: string, message: string) => void;
}

const ALL_SUBJECTS: SubjectKey[] = [
  'physics',
  'history',
  'arabic',
  'english',
  'review',
  'activity',
];

const QUICK_ACTIVITIES = [
  'حل امتحان / نموذج إضافي',
  'مراجعة سريعة وحفظ قوانين',
  'تلخيص نقاط مهمة',
  'تمرين / راحة ذهنية',
];

export function ScheduleView({
  snapshot,
  competitor,
  selectedDay,
  togglingTaskId,
  onSelectDay,
  onToggleTask,
  onSnapshotUpdate,
  onNotify,
}: ScheduleViewProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Inline Edit State
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('2');
  const [editSubject, setEditSubject] = useState<SubjectKey>('activity');
  const [savingEdit, setSavingEdit] = useState(false);

  // Quick Add Activity / Task State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState('1.5');
  const [newSubject, setNewSubject] = useState<SubjectKey>('activity');
  const [addingTask, setAddingTask] = useState(false);

  const isMine = snapshot.me.competitorKey === competitor;
  const canEditSchedule = isMine || snapshot.me.isAdmin;
  const stats = snapshot.stats[competitor];
  const dayInfo = snapshot.days.find((d) => d.dayNumber === selectedDay) ?? snapshot.days[0];
  const dayStatus = stats.days.find((d) => d.dayNumber === dayInfo.dayNumber)!;

  const isReviewDay = dayInfo.dayNumber === 13 || dayInfo.dayNumber === 25;

  const dayTasks = useMemo(() => {
    const raw = snapshot.tasks.filter(
      (t) => t.competitorKey === competitor && t.dayNumber === dayInfo.dayNumber,
    );
    if (filter === 'pending') return raw.filter((t) => !t.isCompleted);
    if (filter === 'completed') return raw.filter((t) => t.isCompleted);
    return raw;
  }, [snapshot.tasks, competitor, dayInfo.dayNumber, filter]);

  const accentBorder = competitor === 'faris' ? 'border-blue-500/50' : 'border-violet-500/50';
  const accentText = competitor === 'faris' ? 'text-blue-400' : 'text-violet-400';
  const accentBar = competitor === 'faris' ? 'bg-blue-500' : 'bg-violet-500';
  const isLocked = dayStatus.status === 'locked';
  const isCompleted = dayStatus.status === 'completed';
  const canGoNext = dayInfo.dayNumber < snapshot.days.length && isCompleted;

  const allowedSubjects = dayInfo.isArabicOnly
    ? (['arabic', 'activity'] as SubjectKey[])
    : ALL_SUBJECTS;

  const startEdit = (task: StudyTaskDTO) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDuration(String(task.durationHours));
    setEditSubject(task.subject);
  };

  const handleSaveEdit = async (task: StudyTaskDTO) => {
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const res = await authFetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle.trim(),
          durationHours: Number(editDuration),
          subject: editSubject,
          dayNumber: task.dayNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر تعديل المهمة.');
      onSnapshotUpdate(data.snapshot);
      setEditingTaskId(null);
      onNotify('success', 'تم التحديث', 'تم حفظ تعديل المهمة ومزامنته فورًا.');
    } catch (err) {
      onNotify('error', 'تعذر التعديل', err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    try {
      const res = await authFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر حذف المهمة.');
      onSnapshotUpdate(data.snapshot);
      onNotify('success', 'تم الحذف', 'تم حذف النشاط من جدول اليوم.');
    } catch (err) {
      onNotify('error', 'تعذر الحذف', err instanceof Error ? err.message : 'حدث خطأ.');
    }
  };

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAddingTask(true);
    try {
      const safeSubject: SubjectKey =
        dayInfo.isArabicOnly && newSubject !== 'arabic' && newSubject !== 'activity'
          ? 'activity'
          : newSubject;
      const res = await authFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          competitorKey: competitor,
          dayNumber: dayInfo.dayNumber,
          subject: safeSubject,
          title: newTitle.trim(),
          durationHours: Number(newDuration),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر إضافة النشاط.');
      onSnapshotUpdate(data.snapshot);
      setNewTitle('');
      setShowAddForm(false);
      onNotify('success', 'تمت الإضافة', `تمت إضافة النشاط إلى اليوم ${dayInfo.dayNumber}.`);
    } catch (err) {
      onNotify('error', 'تعذر الإضافة', err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setAddingTask(false);
    }
  };

  return (
    <div className="space-y-6 animate-camp-enter">
      {/* Schedule Header */}
      <div className="rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <CompetitorCrest competitor={competitor} size="md" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">
                جدول {competitor === 'faris' ? 'فارس' : 'علي'}
              </h2>
              <span className="text-xs text-slate-400">
                · {stats.completedDays}/25 يوم مكتمل
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              اليوم المفتوح حاليًا:{' '}
              <span className={`font-bold ${accentText}`}>اليوم {stats.unlockedDay}</span> (
              {stats.completionPercent}% إجمالي الإنجاز)
            </p>
          </div>
        </div>

        {!isMine ? (
          <div className="inline-flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3.5 py-2">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>
              وضع المشاهدة للتقدم — لا يمكنك تحديد مهام {competitor === 'faris' ? 'فارس' : 'علي'}
            </span>
          </div>
        ) : (
          <div className="text-left">
            <p className="font-mono-num text-xl font-bold text-white">{stats.totalPoints} pts</p>
            <p className="text-xs text-slate-400">
              {stats.completedTasks} منجزة · {stats.remainingTasks} متبقية
            </p>
          </div>
        )}
      </div>

      {/* Main Split: 25-Day Timeline Sidebar + Active Day Workspace */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* 25-Day Timeline */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md p-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-white">مسار الأيام (25 يومًا)</h3>
            <span className="text-xs text-slate-400 font-mono-num">
              {stats.completedDays}/25
            </span>
          </div>

          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible lg:max-h-[680px] lg:overflow-y-auto pb-2 lg:pb-0 lg:pl-1">
            {snapshot.days.map((day) => {
              const ds = stats.days.find((d) => d.dayNumber === day.dayNumber)!;
              const isSelected = day.dayNumber === dayInfo.dayNumber;
              const dayReview = day.dayNumber === 13 || day.dayNumber === 25;

              const statusIcon =
                ds.status === 'completed' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : ds.status === 'unlocked' ? (
                  <Unlock className={`w-4 h-4 shrink-0 ${accentText}`} />
                ) : (
                  <Lock className="w-4 h-4 text-slate-600 shrink-0" />
                );

              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => {
                    onSelectDay(day.dayNumber);
                    setEditingTaskId(null);
                    setShowAddForm(false);
                  }}
                  className={`shrink-0 lg:w-full text-right rounded-lg border px-3.5 py-3 transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? `${accentBorder} bg-slate-800/75`
                      : ds.status === 'locked'
                        ? 'border-slate-800/60 bg-[#0D1018] hover:border-slate-700 text-slate-500'
                        : 'border-slate-800/80 bg-[#0F131C] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {statusIcon}
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-bold whitespace-nowrap ${
                          isSelected
                            ? 'text-white'
                            : ds.status === 'locked'
                              ? 'text-slate-400'
                              : 'text-slate-200'
                        }`}
                      >
                        اليوم {day.dayNumber}
                        {day.isArabicOnly ? ' · عربي' : dayReview ? ' · مراجعة' : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 whitespace-nowrap mt-0.5">
                        {day.weekdayAr} {day.dateLabelAr}
                      </p>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className={`font-mono-num text-[11px] shrink-0 ${
                      ds.status === 'completed'
                        ? 'text-emerald-400'
                        : ds.status === 'unlocked'
                          ? 'text-slate-300'
                          : 'text-slate-600'
                    }`}
                  >
                    {ds.completedTasks}/{ds.totalTasks}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Day Details, Inline Editor & Tasks */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{dayInfo.weekdayAr}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dayInfo.dateLabelAr}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      isCompleted
                        ? 'text-emerald-400 font-semibold'
                        : isLocked
                          ? 'text-slate-500'
                          : `${accentText} font-semibold`
                    }
                  >
                    {isCompleted ? 'مكتمل 100%' : isLocked ? 'مغلق' : 'مفتوح للعمل'}
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-white">
                  اليوم {dayInfo.dayNumber} من 25
                </h3>
                {dayInfo.isArabicOnly && (
                  <p className="text-xs text-emerald-400 inline-flex items-center gap-1.5 pt-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{dayInfo.arabicLabel} — يمكنك أيضًا إضافة أنشطة إضافية</span>
                  </p>
                )}
                {isReviewDay && (
                  <p className="text-xs text-amber-400 inline-flex items-center gap-1.5 pt-1">
                    <Target className="w-3.5 h-3.5" />
                    <span>
                      {dayInfo.dayNumber === 13
                        ? 'يوم المراجعة العامة لمنتصف الكامب (على ما سبق دراسته)'
                        : 'يوم المراجعة العامة النهائية الشاملة للكامب'}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEditSchedule && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/35 text-blue-300 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة نشاط لليوم</span>
                  </button>
                )}

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0E15] border border-slate-800">
                  {(['all', 'pending', 'completed'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        filter === key
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {key === 'all' ? 'الكل' : key === 'pending' ? 'المتبقي' : 'المكتمل'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Day Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">
                  تقدم اليوم ({dayStatus.completedTasks} من {dayStatus.totalTasks} مهام ·{' '}
                  {dayStatus.completedHours}/{dayStatus.totalHours} س)
                </span>
                <span className="font-mono-num font-bold text-white">
                  {dayStatus.progressPercent}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full progress-shimmer transition-all duration-500 ${
                    isCompleted ? 'bg-emerald-500' : accentBar
                  }`}
                  style={{ width: `${dayStatus.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Quick Add Custom Activity Form */}
            {showAddForm && canEditSchedule && (
              <form
                onSubmit={handleAddActivity}
                className="rounded-lg border border-blue-500/35 bg-[#0C111C] p-4 space-y-4 animate-camp-enter"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-white">
                    إضافة نشاط أو مهمة جديدة لليوم {dayInfo.dayNumber}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label="إغلاق النموذج"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* One-click quick suggestions */}
                <div className="flex flex-wrap gap-2">
                  {QUICK_ACTIVITIES.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setNewTitle(label);
                        setNewSubject('activity');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800/60 hover:border-blue-400 text-slate-300 transition-colors cursor-pointer"
                    >
                      + {label}
                    </button>
                  ))}
                </div>

                <div className="grid sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-6 space-y-1">
                    <label className="text-[11px] text-slate-400 block">اسم النشاط أو المهمة</label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="مثال: حل نموذج إضافي أو ساعة رياضة..."
                      className="w-full rounded-lg border border-slate-700 bg-[#090B10] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] text-slate-400 block">النوع / المادة</label>
                    <select
                      value={
                        dayInfo.isArabicOnly && newSubject !== 'arabic' && newSubject !== 'activity'
                          ? 'activity'
                          : newSubject
                      }
                      onChange={(e) => setNewSubject(e.target.value as SubjectKey)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090B10] px-2.5 py-2 text-xs text-white"
                    >
                      {allowedSubjects.map((s) => (
                        <option key={s} value={s}>
                          {SUBJECT_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] text-slate-400 block">المدة (ساعات)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      value={newDuration}
                      onChange={(e) => setNewDuration(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090B10] px-3 py-2 text-xs text-white font-mono-num"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3.5 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={addingTask || !newTitle.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{addingTask ? 'جاري الإضافة...' : 'حفظ النشاط في اليوم'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Completed Day Celebration Strip */}
            {isCompleted && (
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-4 animate-camp-enter">
                <div className="flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-emerald-400 shrink-0 animate-float-gentle" />
                  <div>
                    <p className="text-sm font-bold text-emerald-200">
                      ممتاز! اكتمل اليوم {dayInfo.dayNumber} بنسبة 100%
                    </p>
                    <p className="text-xs text-emerald-300/80 mt-0.5">
                      {dayStatus.completedAt
                        ? `وقت الإنهاء: ${formatTimestampAr(dayStatus.completedAt)} · +100 نقطة مكافأة`
                        : '+100 نقطة مكافأة'}
                    </p>
                  </div>
                </div>
                {canGoNext && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(dayInfo.dayNumber + 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>الانتقال لليوم {dayInfo.dayNumber + 1}</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Locked Day Banner */}
            {isLocked && (
              <div className="rounded-lg border border-slate-700/80 bg-[#0B0E15] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Lock className="w-5 h-5 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-slate-200">هذا اليوم مغلق حاليًا</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      لفتح اليوم {dayInfo.dayNumber}، يجب إنهاء جميع مهام اليوم{' '}
                      {dayInfo.dayNumber - 1} بنسبة 100% أولًا. يمكنك التعديل أو إضافة أنشطة مسبقًا.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDay(stats.unlockedDay)}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  افتح اليوم {stats.unlockedDay}
                </button>
              </div>
            )}

            {/* Task List with Inline Editing */}
            <div className="divide-y divide-slate-800/80">
              {dayTasks.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  لا توجد مهام مطابقة للتصفية المحددة في هذا اليوم.
                </div>
              ) : (
                dayTasks.map((task) => {
                  const canToggle = isMine && !isLocked && togglingTaskId !== task.id;
                  const isEditing = editingTaskId === task.id;

                  if (isEditing) {
                    return (
                      <div key={task.id} className="py-4 space-y-3 animate-camp-enter">
                        <div className="grid sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-6 space-y-1">
                            <label className="text-[11px] text-slate-400 block">اسم المهمة</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2 text-xs text-white"
                            />
                          </div>
                          <div className="sm:col-span-3 space-y-1">
                            <label className="text-[11px] text-slate-400 block">المادة / النوع</label>
                            <select
                              value={editSubject}
                              onChange={(e) => setEditSubject(e.target.value as SubjectKey)}
                              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-2.5 py-2 text-xs text-white"
                            >
                              {allowedSubjects.map((s) => (
                                <option key={s} value={s}>
                                  {SUBJECT_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-3 space-y-1">
                            <label className="text-[11px] text-slate-400 block">الساعات</label>
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              max="10"
                              value={editDuration}
                              onChange={(e) => setEditDuration(e.target.value)}
                              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2 text-xs text-white font-mono-num"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(task)}
                            disabled={savingEdit || !editTitle.trim()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={task.id}
                      className={`py-4 flex items-center justify-between gap-4 transition-opacity ${
                        isLocked ? 'opacity-70' : 'opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => canToggle && onToggleTask(task)}
                        disabled={!canToggle}
                        className={`flex items-start gap-3.5 text-right flex-1 min-w-0 group ${
                          canToggle ? 'cursor-pointer' : 'cursor-not-allowed'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                            task.isCompleted
                              ? 'bg-emerald-500 border-emerald-500 text-slate-950 scale-100'
                              : canToggle
                                ? 'border-slate-600 group-hover:border-blue-400 group-hover:scale-105 bg-[#0B0E15]'
                                : 'border-slate-700 bg-[#0B0E15]'
                          }`}
                        >
                          {togglingTaskId === task.id ? (
                            <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                          ) : task.isCompleted ? (
                            <Check className="w-4 h-4 stroke-[3]" />
                          ) : null}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold leading-relaxed ${
                              task.isCompleted ? 'text-slate-400 line-through' : 'text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                            <span
                              className={`inline-flex items-center gap-1 ${SUBJECT_COLOR_CLASS[task.subject]}`}
                            >
                              <SubjectIcon subject={task.subject} className="w-3.5 h-3.5" />
                              {SUBJECT_LABELS[task.subject]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono-num">
                              <Clock className="w-3 h-3" />
                              {task.durationHours} س
                            </span>
                            {task.completedAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-400/90">
                                  أُنجزت {formatTimestampAr(task.completedAt)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          dir="ltr"
                          className={`font-mono-num text-xs font-bold ${
                            task.isCompleted ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {task.points} pts
                        </span>

                        {canEditSchedule && (
                          <div className="flex items-center gap-1 mr-1">
                            <button
                              type="button"
                              onClick={() => startEdit(task)}
                              className="p-1.5 rounded-md border border-transparent hover:border-slate-700 text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
                              aria-label="تعديل المهمة"
                              title="تعديل المهمة"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-1.5 rounded-md border border-transparent hover:border-red-500/40 text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                              aria-label="حذف المهمة"
                              title="حذف المهمة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
