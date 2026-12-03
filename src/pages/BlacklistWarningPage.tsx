import React, { useEffect, useRef } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { MascotCloud } from '../components/MascotCloud';
import { ClockIcon, ShieldAlertIcon } from '../components/icons/GeometricIcons';
import { useI18n } from '../i18n/translations';
import { isTauriRuntime, tauriApi } from '../services/tauriApi';
import type { AppSettings, LiveState } from '../types/models';
import { formatDurationShort } from '../utils/formatters';

interface BlacklistWarningPageProps {
  live: LiveState;
  settings: AppSettings | null;
  onDismiss: (method: 'button' | 'esc') => void;
  onStartRest: () => void;
}

export const BlacklistWarningPage: React.FC<BlacklistWarningPageProps> = ({
  live,
  settings,
  onDismiss,
  onStartRest,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const focusNow = () => {
      if (document.hidden) return;
      try {
        window.focus();
      } catch {
        // ignore in test env
      }
      rootRef.current?.focus();
    };
    focusNow();
    const timer = window.setTimeout(focusNow, 80);

    let unlistenFocus: (() => void) | undefined;
    tauriApi.onFocusOverlay(focusNow).then((fn) => (unlistenFocus = fn));

    let rafId = 0;
    if (isTauriRuntime()) {
      rafId = window.requestAnimationFrame(() => {
        try {
          const label = getCurrentWebviewWindow().label;
          tauriApi.notifyOverlayReady(label).catch(() => {});
        } catch {
          // ignore outside Tauri webview
        }
      });
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss('esc');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      unlistenFocus?.();
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onDismiss]);

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none focus:outline-none"
      style={{ backgroundColor: '#0F172A' }}
    >
      <div className="absolute top-8 left-10 w-28 h-28 rounded-3xl bg-[#FB7185]/25 pointer-events-none" />
      <div className="absolute bottom-10 right-12 w-32 h-32 rounded-3xl bg-[#4C6BFF]/25 pointer-events-none" />
      <div className="absolute top-1/4 right-14 w-16 h-16 rounded-2xl bg-[#1E293B] pointer-events-none" />

      <div
        className="relative w-full max-w-lg rounded-[36px] overflow-hidden shadow-2xl pop-in grid grid-cols-2"
        style={{ backgroundColor: '#F3F6FB' }}
      >
        <div className="col-span-1 h-48 bg-[#F3F6FB]" />
        <div className="col-span-1 h-48 bg-[#151D2E]" />
        <div className="col-span-1 h-52 bg-[#151D2E]" />
        <div className="col-span-1 h-52 bg-[#F3F6FB]" />

        <div className="absolute inset-0 flex flex-col items-center justify-between p-6 md:p-8">
          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#FB7185] text-[#151D2E] shadow-lg">
              <ShieldAlertIcon className="w-4 h-4" />
              {t.blacklistActiveBadge}
            </span>
            <MascotCloud
              mood="angry"
              customImageUrl={settings?.custom_mascot_data_url}
              className="w-28 h-28"
            />
          </div>

          <div className="w-full max-w-sm rounded-2xl p-3.5 bg-[#151D2E] text-white shadow-lg flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">{live.active_app}</div>
              <div className="text-xs font-bold text-slate-400 truncate">{live.active_title}</div>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FB7185]/20 text-[#FB7185] text-xs font-extrabold tabular-nums shrink-0">
              {t.todayDuration(formatDurationShort(live.blacklist_used_sec))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 w-full">
            <button
              onClick={onStartRest}
              className="px-6 py-2.5 rounded-full text-sm font-extrabold text-[#0F172A] shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg, #5EEAD4, #2DD4BF)' }}
            >
              <ClockIcon className="w-4 h-4" />
              {t.restBtn(settings?.rest_min ?? 5)}
            </button>
            <button
              onClick={() => onDismiss('button')}
              className="px-5 py-2.5 rounded-full text-sm font-extrabold text-white bg-[#334155] hover:bg-[#1E293B] shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
              {t.dismissViolationBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
