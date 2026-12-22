import { useState, type FormEvent } from 'react';
import { Plus, Save, Trash2, Shield, Edit2, X } from 'lucide-react';
import {
  SUBJECT_LABELS,
  type CampSnapshotDTO,
  type CompetitorKey,
  type StudyTaskDTO,
  type SubjectKey,
} from '../shared/types';
import { authFetch } from '../lib/firebase';

interface SettingsViewProps {
  snapshot: CampSnapshotDTO;
  onSnapshotUpdate: (next: CampSnapshotDTO) => void;
  onNotify: (tone: 'success' | 'error', title: string, message: string) => void;
}

const SUBJECT_OPTIONS: SubjectKey[] = [
  'physics',
  'history',
  'arabic',
  'english',
  'review',
  'activity',
];

export function SettingsView({ snapshot, onSnapshotUpdate, onNotify }: SettingsViewProps) {
  const { me, config } = snapshot;

  // Email allowlist state (Admin only)
  const [farisEmail, setFarisEmail] = useState(config.farisEmailAllowlist ?? '');
  const [aliEmail, setAliEmail] = useState(config.aliEmailAllowlist ?? '');
  const [savingEmails, setSavingEmails] = useState(false);

  // Schedule editor state
  const [targetCompetitor, setTargetCompetitor] = useState<CompetitorKey>(me.competitorKey);
  const [filterDay, setFilterDay] = useState<number>(1);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('2');
  const [editSubject, setEditSubject] = useState<SubjectKey>('physics');
  const [editDay, setEditDay] = useState(1);
  const [savingTask, setSavingTask] = useState(false);

  // New task form
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState('2');
  const [newSubject, setNewSubject] = useState<SubjectKey>('physics');
  const [addingTask, setAddingTask] = useState(false);

  const activeCompetitor: CompetitorKey = me.isAdmin ? targetCompetitor : me.competitorKey;
  const selectedDayInfo = snapshot.days.find((d) => d.dayNumber === filterDay);

  const tasksInDay = snapshot.tasks.filter(
    (t) => t.competitorKey === activeCompetitor && t.dayNumber === filterDay,
  );

  const handleSaveEmails = async (e: FormEvent) => {
    e.preventDefault();
    setSavingEmails(true);
    try {
      const res = await authFetch('/api/camp/settings/emails', {
        method: 'PUT',
        body: JSON.stringify({
          farisEmail: farisEmail.trim(),
          aliEmail: aliEmail.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر حفظ الحسابات.');
      onSnapshotUpdate(data.snapshot);
      onNotify('success', 'تم الحفظ', 'تم تحديث حسابات Google المصرح لها بالدخول للكامب.');
    } catch (err) {
      onNotify('error', 'خطأ في الحفظ', err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setSavingEmails(false);
    }
  };

  const startEdit = (task: StudyTaskDTO) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDuration(String(task.durationHours));
    setEditSubject(task.subject);
    setEditDay(task.dayNumber);
  };

  const handleSaveEdit = async (taskId: number) => {
    setSavingTask(true);
    try {
      const res = await authFetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle.trim(),
          durationHours: Number(editDuration),
          subject: editSubject,
          dayNumber: Number(editDay),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر تعديل المهمة.');
      onSnapshotUpdate(data.snapshot);
      setEditingTaskId(null);
      onNotify('success', 'تم التحديث', 'تم حفظ تعديلات المهمة ومزامنتها فورًا.');
    } catch (err) {
      onNotify('error', 'تعذر التعديل', err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAddingTask(true);
    try {
      const effectiveSubject: SubjectKey = selectedDayInfo?.isArabicOnly ? 'arabic' : newSubject;
      const res = await authFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          competitorKey: activeCompetitor,
          dayNumber: filterDay,
          subject: effectiveSubject,
          title: newTitle.trim(),
          durationHours: Number(newDuration),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر إضافة المهمة.');
      onSnapshotUpdate(data.snapshot);
      setNewTitle('');
      onNotify('success', 'تمت الإضافة', 'تمت إضافة المهمة إلى الجدول بنجاح.');
    } catch (err) {
      onNotify('error', 'تعذر الإضافة', err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    try {
      const res = await authFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر حذف المهمة.');
      onSnapshotUpdate(data.snapshot);
      onNotify('success', 'تم الحذف', 'تم حذف المهمة من الجدول.');
    } catch (err) {
      onNotify('error', 'تعذر الحذف', err instanceof Error ? err.message : 'حدث خطأ.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-white">إعدادات الكامب وتعديل الجدول</h2>
        <p className="text-sm text-slate-400 mt-1">
          ربط حسابات Google المصرح لها وتعديل أسماء الدروس والمحاضرات مع حماية أيام العربي الثابتة (4×1).
        </p>
      </div>

      {/* Google Allowlist Section (Admin only) */}
      {me.isAdmin && (
        <form
          onSubmit={handleSaveEmails}
          className="rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-white">ربط حسابات Google (حماية الكامب)</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                أضف بريد Gmail الخاص بفارس وبريد Gmail الخاص بعلي. عند تسجيل علي من جهازه،
                سيتعرف التطبيق عليه تلقائيًا ويمنع أي مستخدم خارجي من الدخول.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="faris-email" className="text-xs font-semibold text-slate-300 block">
                بريد Google الخاص بفارس (Admin)
              </label>
              <input
                id="faris-email"
                type="email"
                dir="ltr"
                value={farisEmail}
                onChange={(e) => setFarisEmail(e.target.value)}
                placeholder="faris@gmail.com"
                className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ali-email" className="text-xs font-semibold text-slate-300 block">
                بريد Google الخاص بعلي
              </label>
              <input
                id="ali-email"
                type="email"
                dir="ltr"
                value={aliEmail}
                onChange={(e) => setAliEmail(e.target.value)}
                placeholder="ali@gmail.com"
                className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingEmails}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingEmails ? 'جاري الحفظ...' : 'حفظ حسابات الدخول'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Schedule Editor Section */}
      <section className="rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white">محرر الجدول والمهام</h3>
            <p className="text-xs text-slate-400 mt-1">
              يمكنك تعديل أسماء المهام مثل «درس فيزياء 1» أو تغيير عدد الساعات في أي وقت.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {me.isAdmin && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0E15] border border-slate-800">
                {(['faris', 'ali'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTargetCompetitor(key)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      activeCompetitor === key
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {key === 'faris' ? 'جدول فارس' : 'جدول علي'}
                  </button>
                ))}
              </div>
            )}

            <select
              value={filterDay}
              onChange={(e) => {
                setFilterDay(Number(e.target.value));
                setEditingTaskId(null);
              }}
              className="rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              {snapshot.days.map((d) => (
                <option key={d.dayNumber} value={d.dayNumber}>
                  اليوم {d.dayNumber} — {d.weekdayAr} {d.dateLabelAr}
                  {d.isArabicOnly ? ' (عربي فقط)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedDayInfo?.isArabicOnly && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            هذا اليوم مخصص لمادة العربي فقط بنظام 4×1 (مستر محمد صلاح). لا يمكن إضافة مواد أخرى في هذا اليوم.
          </div>
        )}

        {/* Existing Tasks List */}
        <div className="divide-y divide-slate-800/80 border-y border-slate-800/80">
          {tasksInDay.map((task) => {
            const isEditing = editingTaskId === task.id;
            return (
              <div key={task.id} className="py-4">
                {isEditing ? (
                  <div className="grid sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5 space-y-1">
                      <label className="text-[11px] text-slate-400 block">اسم المهمة</label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-400 block">المادة</label>
                      <select
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value as SubjectKey)}
                        className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-2.5 py-2 text-xs text-white"
                      >
                        {SUBJECT_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {SUBJECT_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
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
                    <div className="sm:col-span-1 space-y-1">
                      <label className="text-[11px] text-slate-400 block">اليوم</label>
                      <input
                        type="number"
                        min="1"
                        max="25"
                        value={editDay}
                        onChange={(e) => setEditDay(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(task.id)}
                        disabled={savingTask}
                        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTaskId(null)}
                        className="p-2 rounded-lg border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
                        aria-label="إلغاء التعديل"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-100">{task.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {SUBJECT_LABELS[task.subject]} ·{' '}
                        <span className="font-mono-num">{task.durationHours} س</span> ·{' '}
                        <span className="font-mono-num">{task.points} pts</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(task)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-300 cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/40 text-slate-500 hover:text-red-400 cursor-pointer"
                        aria-label="حذف المهمة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Task Form */}
        <form onSubmit={handleAddTask} className="grid sm:grid-cols-12 gap-3 items-end pt-2">
          <div className="sm:col-span-5 space-y-1">
            <label htmlFor="new-task-title" className="text-xs text-slate-400 block">
              إضافة مهمة جديدة لليوم {filterDay}
            </label>
            <input
              id="new-task-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={
                selectedDayInfo?.isArabicOnly ? 'مثال: حل نموذج عربي 4×1' : 'مثال: مراجعة إضافية فيزياء'
              }
              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs text-slate-400 block">المادة</label>
            <select
              value={
                selectedDayInfo?.isArabicOnly && newSubject !== 'arabic' && newSubject !== 'activity'
                  ? 'arabic'
                  : newSubject
              }
              onChange={(e) => setNewSubject(e.target.value as SubjectKey)}
              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2.5 text-xs text-white"
            >
              {(selectedDayInfo?.isArabicOnly
                ? (['arabic', 'activity'] as SubjectKey[])
                : SUBJECT_OPTIONS
              ).map((s) => (
                <option key={s} value={s}>
                  {SUBJECT_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-slate-400 block">الساعات</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="10"
              value={newDuration}
              onChange={(e) => setNewDuration(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#0B0E15] px-3 py-2.5 text-xs text-white font-mono-num"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={addingTask || !newTitle.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
