'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaRegister() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Safe online-first fallback if SW registration is restricted in dev
      });
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!installPrompt || dismissed) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-brand-secondary bg-brand-navy p-4 text-white shadow-elevated">
      <div className="flex-1 text-xs">
        <p className="font-bold text-brand-green">Install Ganacsi Pro App</p>
        <p className="mt-0.5 text-slate-300">
          Ku shubo Ganacsi Pro si aad ugu isticmaasho moobilka iyo kombiyuutarka si degdeg ah.
        </p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await installPrompt.prompt();
          setInstallPrompt(null);
        }}
        className="inline-flex items-center gap-1 rounded-lg bg-brand-green px-3 py-1.5 text-xs font-bold text-brand-navy"
      >
        <Download className="h-3.5 w-3.5" />
        Install
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-slate-400 hover:text-white"
        aria-label="Dismiss install prompt"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
