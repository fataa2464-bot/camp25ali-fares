import { useState } from 'react';
import { CheckCircle2, Trophy, Edit3, RotateCcw } from 'lucide-react';
import type { ActivityLogDTO, CompetitorKey } from '../shared/types';
import { formatTimeAgoAr, formatTimestampAr } from './SubjectMeta';

interface ActivityViewProps {
  activities: ActivityLogDTO[];
}

export function ActivityView({ activities }: ActivityViewProps) {
  const [filter, setFilter] = useState<'all' | CompetitorKey>('all');

  const filtered =
    filter === 'all' ? activities : activities.filter((a) => a.competitorKey === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">سجل الإنجاز المباشر</h2>
          <p className="text-sm text-slate-400 mt-1">
            توثيق لحظي لكل مهمة مكتملة ويوم مُنهى وتحديث في الجدول بوقت التنفيذ الفعلي.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11151E]/85 backdrop-blur-md border border-slate-800">
          {(['all', 'faris', 'ali'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === key
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {key === 'all' ? 'الكل' : key === 'faris' ? 'فارس' : 'علي'}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#11151E]/85 backdrop-blur-md overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            لا توجد أنشطة مسجلة حتى الآن. ابدأ بإنجاز أول مهمة ليظهر السجل هنا لحظيًا.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {filtered.map((item) => {
              const Icon =
                item.eventType === 'day_completed'
                  ? Trophy
                  : item.eventType === 'task_completed'
                    ? CheckCircle2
                    : item.eventType === 'task_unchecked'
                      ? RotateCcw
                      : Edit3;
              const iconColor =
                item.eventType === 'day_completed'
                  ? 'text-amber-400'
                  : item.eventType === 'task_completed'
                    ? 'text-emerald-400'
                    : item.eventType === 'task_unchecked'
                      ? 'text-slate-400'
                      : 'text-blue-400';
              const actorColor =
                item.competitorKey === 'faris' ? 'text-blue-400' : 'text-violet-400';

              return (
                <div
                  key={item.id}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 mt-1 ${iconColor}`} />
                    <div className="min-w-0">
                      <p className="text-sm text-slate-100 leading-relaxed">{item.messageAr}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                        <span className={actorColor}>
                          {item.competitorKey === 'faris' ? 'فارس' : 'علي'}
                        </span>
                        {item.dayNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>اليوم {item.dayNumber}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestampAr(item.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimeAgoAr(item.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  {item.pointsDelta !== 0 && (
                    <span
                      dir="ltr"
                      className={`font-mono-num text-xs font-bold shrink-0 ${
                        item.pointsDelta > 0 ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {item.pointsDelta > 0 ? `+${item.pointsDelta}` : item.pointsDelta} pts
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
