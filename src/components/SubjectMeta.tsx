import { Activity, Atom, BookOpen, Landmark, Languages, Target } from 'lucide-react';
import type { SubjectKey } from '../shared/types';

export const TOJI_BG_PATH = '/src/assets/images/toji_bg_mobile_1797951821468.jpg';
export const HERO_IMAGE_PATH = TOJI_BG_PATH;
export const FARIS_CREST_PATH = '/src/assets/images/crest_faris_1797949190963.jpg';
export const ALI_CREST_PATH = '/src/assets/images/crest_ali_1797949191048.jpg';

export function SubjectIcon({
  subject,
  className = 'w-4 h-4',
}: {
  subject: SubjectKey;
  className?: string;
}) {
  switch (subject) {
    case 'physics':
      return <Atom className={className} />;
    case 'history':
      return <Landmark className={className} />;
    case 'arabic':
      return <BookOpen className={className} />;
    case 'english':
      return <Languages className={className} />;
    case 'review':
      return <Target className={className} />;
    case 'activity':
      return <Activity className={className} />;
  }
}

export const SUBJECT_COLOR_CLASS: Record<SubjectKey, string> = {
  physics: 'text-sky-400',
  history: 'text-amber-400',
  arabic: 'text-emerald-400',
  english: 'text-violet-400',
  review: 'text-slate-300',
  activity: 'text-rose-400',
};

export const SUBJECT_BAR_CLASS: Record<SubjectKey, string> = {
  physics: 'bg-sky-500',
  history: 'bg-amber-500',
  arabic: 'bg-emerald-500',
  english: 'bg-violet-500',
  review: 'bg-slate-400',
  activity: 'bg-rose-500',
};

export function formatTimeAgoAr(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} س`;
  const diffDay = Math.floor(diffHr / 24);
  return `منذ ${diffDay} يوم`;
}

export function formatTimestampAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CompetitorCrest({
  competitor,
  size = 'md',
}: {
  competitor: 'faris' | 'ali';
  size?: 'sm' | 'md' | 'lg';
}) {
  const src = competitor === 'faris' ? FARIS_CREST_PATH : ALI_CREST_PATH;
  const fallbackBg =
    competitor === 'faris'
      ? 'bg-gradient-to-br from-blue-600/30 to-slate-900 text-blue-300'
      : 'bg-gradient-to-br from-violet-600/30 to-slate-900 text-violet-300';
  const dim =
    size === 'lg' ? 'w-16 h-16 rounded-xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-11 h-11 rounded-lg';

  return (
    <div
      className={`${dim} ${fallbackBg} relative shrink-0 overflow-hidden border border-slate-800 flex items-center justify-center`}
    >
      <img
        src={src}
        alt={competitor === 'faris' ? 'شعار فارس' : 'شعار علي'}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <span className="font-display font-bold text-sm absolute inset-0 -z-10 flex items-center justify-center">
        {competitor === 'faris' ? 'F' : 'A'}
      </span>
    </div>
  );
}
