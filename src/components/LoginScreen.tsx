import { Lock, LogIn, ShieldCheck, Zap, CalendarDays, LogOut } from 'lucide-react';
import { ALI_CREST_PATH, FARIS_CREST_PATH, HERO_IMAGE_PATH } from './SubjectMeta';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  loading: boolean;
  error: string | null;
  signedInEmail?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function LoginScreen({
  loading,
  error,
  signedInEmail,
  onSignIn,
  onSignOut,
}: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 grid lg:grid-cols-12 items-stretch">
      {/* Left/Main Sign-In Column */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 border-b lg:border-b-0 lg:border-l border-slate-800/80 bg-[#0B0E15]">
        <div>
          <div className="flex items-center justify-between gap-4">
            <span
              dir="ltr"
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              25 DAY STUDY CAMP
            </span>
            <span
              dir="ltr"
              className="font-mono-num text-xs text-slate-400 whitespace-nowrap shrink-0"
            >
              FARIS × ALI
            </span>
          </div>
        </div>

        <div className="my-12 max-w-md space-y-8">
          <div className="space-y-4">
            <p className="text-sm text-blue-400 font-semibold">
              من الثلاثاء 22 ديسمبر 2026 إلى الجمعة 15 يناير 2027
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white [text-wrap:balance]">
              كامب مذاكرة تنافسي لمدة 25 يومًا بمزامنة لحظية
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              منصة خاصة بين فارس وعلي لإنهاء المنهج المتراكم بنظام فتح أيام مستقل تمامًا لكل شخص،
              وحفظ فوري داخل قاعدة بيانات PostgreSQL مع تحديث مباشر بين الجهازين.
            </p>
          </div>

          <div className="flex items-center gap-4 py-4 border-y border-slate-800/80">
            <div className="flex items-center gap-3 flex-1">
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-blue-500/40 shrink-0 bg-slate-900">
                <img
                  src={FARIS_CREST_PATH}
                  alt="شعار فارس"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p dir="ltr" className="font-display font-bold text-sm text-white">
                  FARIS
                </p>
                <p className="text-xs text-slate-400">فيزياء · تاريخ · عربي · إنجليزي</p>
              </div>
            </div>
            <span dir="ltr" className="font-mono-num text-xs text-slate-500">
              VS
            </span>
            <div className="flex items-center gap-3 flex-1">
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-violet-500/40 shrink-0 bg-slate-900">
                <img
                  src={ALI_CREST_PATH}
                  alt="شعار علي"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p dir="ltr" className="font-display font-bold text-sm text-white">
                  ALI
                </p>
                <p className="text-xs text-slate-400">تاريخ · إنجليزي · فيزياء · عربي</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200 leading-relaxed space-y-2">
              <p className="font-semibold text-red-300">تعذر الدخول إلى الكامب</p>
              <p>{error}</p>
              {signedInEmail && (
                <div className="flex items-center justify-between pt-2 border-t border-red-500/20 text-xs">
                  <span dir="ltr" className="font-mono-num text-red-200/80">
                    {signedInEmail}
                  </span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 text-red-200 hover:text-white underline cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    تبديل الحساب
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">
                {loading ? 'جاري التحقق من الحساب...' : 'تسجيل الدخول بحساب Google'}
              </span>
            </button>
            <div className="flex justify-center pt-1">
              <PWAInstallButton />
            </div>
            <p className="text-xs text-slate-500 text-center">
              يتم تحديد هوية فارس أو علي تلقائيًا من حساب Google المسجّل دون أي اختيار يدوي.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800/80 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
            <span>حماية صلاحيات</span>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-violet-400 shrink-0" />
            <span>مزامنة لحظية</span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>فتح أيام مستقل</span>
          </div>
        </div>
      </div>

      {/* Visual Arena Side */}
      <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-screen overflow-hidden bg-[#090B10]">
        <img
          src={HERO_IMAGE_PATH}
          alt="خلفية توجي المظلمة لكامب 25 يومًا"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/55 to-[#090B10]/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090B10]/40 via-transparent to-[#0B0E15]/80" />

        <div className="absolute bottom-8 right-8 left-8 sm:bottom-12 sm:right-12 sm:left-12 space-y-6 max-w-xl">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <CalendarDays className="w-4 h-4 text-blue-400" />
            <span>أيام العربي الثابتة (4×1)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">22 Dec · 25 Dec · 29 Dec · 01 Jan</span>
          </div>
          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-white/15">
            <div>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white">25</p>
              <p className="text-xs text-slate-300 mt-1">يومًا تنافسيًا</p>
            </div>
            <div>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white">100%</p>
              <p className="text-xs text-slate-300 mt-1">لفتح اليوم التالي</p>
            </div>
            <div>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white">4×1</p>
              <p className="text-xs text-slate-300 mt-1">أيام عربي موحّدة</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
