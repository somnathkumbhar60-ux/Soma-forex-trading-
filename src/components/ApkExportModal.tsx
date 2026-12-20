import React, {useState} from 'react';
import {Check, Copy, Download, Smartphone, X} from 'lucide-react';

interface ApkExportModalProps {
  open: boolean;
  onClose: () => void;
}

const LOCAL_COMMANDS = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

export const ApkExportModal: React.FC<ApkExportModalProps> = ({open, onClose}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyCommands = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_COMMANDS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#1e2433] bg-[#131722] p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-700 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="apk-modal-title" className="text-lg font-bold text-slate-100">
              Android APK &amp; GitHub Build
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              This project is preconfigured with Capacitor and a GitHub Actions workflow that compiles an installable Android APK automatically.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close APK guide"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-[#0b0e14] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Download className="h-4 w-4 text-amber-400" />
            <span>Method 1: One-click GitHub APK Build (Recommended)</span>
          </h3>
          <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
            <li>Click the <strong>GitHub</strong> button in AI Studio chat to push this app to <code className="font-mono text-amber-300">somnathkumbhar60-ux/Soma-forex-trading</code>.</li>
            <li>Open the <strong>Actions</strong> tab and wait for <strong>Build Android APK</strong> to complete (runs automatically on push to <code className="font-mono text-amber-300">main</code>).</li>
            <li>Open <strong>Releases</strong> (or the Actions artifact) and download <code className="font-mono text-emerald-300">Soma-5EMA-BTCUSD.apk</code> directly to your phone.</li>
          </ol>
        </div>

        <div className="space-y-2 border-t border-[#1e2433] pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-blue-400" />
              <span>Method 2: Build locally with Capacitor</span>
            </h3>
            <button
              onClick={copyCommands}
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1e2433] bg-[#0b0e14] px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-[#1e2433] bg-[#0b0e14] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
{LOCAL_COMMANDS}
          </pre>
        </div>

        <div className="text-[11px] text-slate-400 border-t border-[#1e2433] pt-3">
          Included config files: <span className="font-mono text-slate-300">capacitor.config.ts</span> ·{' '}
          <span className="font-mono text-slate-300">.github/workflows/build-apk.yml</span> ·{' '}
          <span className="font-mono text-slate-300">README.md</span>
        </div>
      </div>
    </div>
  );
};
