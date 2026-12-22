import { useState } from 'react';
import {
  Download,
  Monitor,
  Smartphone,
  WifiOff,
  X,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<'pc' | 'mobile'>(
    isMobile ? 'mobile' : 'pc',
  );
  const [installing, setInstalling] = useState(false);

  if (isInstalled) return null;

  const handleDirectInstall = async () => {
    setInstalling(true);
    try {
      const accepted = await install();
      if (accepted) setOpen(false);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelectedPlatform(isMobile ? 'mobile' : 'pc');
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 hover:bg-blue-600/25 text-blue-300 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>تحميل / تثبيت</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تحميل وتثبيت تطبيق 25 Day Study Camp"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#11151E] p-6 space-y-5 shadow-2xl animate-camp-enter max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">تحميل التطبيق المستقل</h2>
                <p className="text-xs text-slate-400 mt-1">
                  اختر نسختك: كمبيوتر (Windows .exe / تثبيت مباشر) أو موبايل (Android .apk / iPhone).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform Switcher: PC vs Mobile */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#090B10] border border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedPlatform('pc')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  selectedPlatform === 'pc'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="w-4 h-4 shrink-0" />
                <span>الكمبيوتر (EXE / PC)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlatform('mobile')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  selectedPlatform === 'mobile'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>الموبايل (APK / iOS)</span>
              </button>
            </div>

            {selectedPlatform === 'pc' ? (
              <div className="space-y-3">
                {/* Instant Standalone PWA */}
                <div className="rounded-lg border border-blue-500/30 bg-[#0B0E15] p-4 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-blue-400" />
                    1. تثبيت فوري مستقل الآن (Windows / Mac / Linux)
                  </p>
                  {isInstallable ? (
                    <p className="text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      متصفحك جاهز لتثبيت التطبيق المستقل الآن بضغطة واحدة!
                    </p>
                  ) : (
                    <p>
                      من شريط عنوان Chrome أو Edge بالأعلى اضغط أيقونة التثبيت واختر{' '}
                      <strong className="text-white">Install StudyCamp</strong> ليُثبت كبرنامج مستقل على سطح المكتب.
                    </p>
                  )}
                </div>

                {/* Standalone Windows .exe via GitHub Actions */}
                <div className="rounded-lg border border-slate-800 bg-[#0B0E15] p-4 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-amber-400" />
                    2. ملف تثبيت Windows المستقل (.exe عبر GitHub)
                  </p>
                  <p>
                    تم تجهيز إعداد <span dir="ltr" className="font-mono-num text-blue-300">Electron</span>{' '}
                    وملف البناء التلقائي داخل المشروع:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>ارفع المشروع إلى GitHub من زر GitHub في المحادثة.</li>
                    <li>افتح تبويب <strong>Actions</strong> ثم اختر <strong>Build Windows EXE &amp; Android APK</strong>.</li>
                    <li>اضغط <strong>Run workflow</strong> وحمّل ملف <strong className="font-mono-num text-white">StudyCamp-Windows-EXE</strong>.</li>
                  </ol>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Instant Mobile Install */}
                <div className="rounded-lg border border-violet-500/30 bg-[#0B0E15] p-4 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-violet-400" />
                    1. تثبيت فوري مستقل الآن ({isIOS ? 'iPhone / iPad' : 'Android & iPhone'})
                  </p>
                  <p>
                    <strong className="text-violet-300">Android (Chrome):</strong> اضغط (⋮) ثم{' '}
                    <strong>Install App / إضافة إلى الشاشة الرئيسية</strong>.
                  </p>
                  <p>
                    <strong className="text-blue-300">iPhone (Safari):</strong> اضغط زر المشاركة (Share) ثم{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                </div>

                {/* Standalone Android .apk via GitHub Actions */}
                <div className="rounded-lg border border-slate-800 bg-[#0B0E15] p-4 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-400" />
                    2. ملف تثبيت Android المستقل (.apk عبر GitHub)
                  </p>
                  <p>
                    تم تجهيز إعداد <span dir="ltr" className="font-mono-num text-violet-300">Capacitor Android</span>{' '}
                    وملف البناء التلقائي داخل المشروع:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>ارفع المشروع إلى GitHub من زر GitHub في المحادثة.</li>
                    <li>افتح تبويب <strong>Actions</strong> ثم اختر <strong>Build Windows EXE &amp; Android APK</strong>.</li>
                    <li>اضغط <strong>Run workflow</strong> وحمّل ملف <strong className="font-mono-num text-white">StudyCamp-Android-APK</strong>.</li>
                  </ol>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                إغلاق
              </button>
              {isInstallable && (
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  disabled={installing}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{installing ? 'جاري التثبيت...' : 'تثبيت الآن على جهازي'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-600/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>وضع عدم الاتصال — ستعود المزامنة فور رجوع الإنترنت</span>
    </div>
  );
}
