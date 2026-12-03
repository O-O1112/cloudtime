import React from 'react';
import { MascotCloud } from '../components/MascotCloud';
import { ClockIcon, PauseIcon } from '../components/icons/GeometricIcons';
import { useI18n } from '../i18n/translations';
import type { AppSettings, LiveState } from '../types/models';
import { categoryColor, formatDurationShort } from '../utils/formatters';

interface TrayPopoverPageProps {
  live: LiveState;
  settings: AppSettings | null;
  focusPct?: number;
  onPause15m: () => void;
  onStartRest: () => void;
  onOpenOverview: () => void;
  onOpenReport: () => void;
}

export const TrayPopoverPage: React.FC<TrayPopoverPageProps> = ({
  live,
  settings,
  focusPct = 86,
  onPause15m,
  onStartRest,
  onOpenOverview,
  onOpenReport,
}) => {
  const { t } = useI18n();
  const remainingSec = Math.max(0, live.daily_limit_sec - live.daily_used_sec);
  const ratio = Math.min(1, remainingSec / Math.max(1, live.daily_limit_sec));
  const circ = 238.76;
  const offset = circ * (1 - ratio);

  return (
    <div className="w-full max-w-[344px] mx-auto rounded-[28px] overflow-hidden shadow-2xl border border-slate-200/80 bg-white pop-in">
      <div className="p-6 text-white space-y-4" style={{ backgroundColor: '#151D2E' }}>
        <div className="flex items-center justify-between gap-4">
          <MascotCloud
            mood={live.mascot_mood}
            customImageUrl={settings?.custom_mascot_data_url}
            className="w-24 h-24"
          />
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="38" fill="none" stroke="#243049" strokeWidth="9" />
              <circle
                cx="48"
                cy="48"
                r="38"
                fill="none"
                stroke="url(#trayRingGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
              />
              <defs>
                <linearGradient id="trayRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#2DD4BF" />
                  <stop offset="100%" stopColor="#8B8BFF" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute text-center">
              <div className="text-sm font-extrabold tabular-nums">
                {formatDurationShort(remainingSec)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-extrabold truncate max-w-[200px]"
            style={{
              backgroundColor: `${categoryColor(live.active_category)}28`,
              color: categoryColor(live.active_category),
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: categoryColor(live.active_category) }}
            />
            <span className="truncate">{live.active_app}</span>
          </span>
          <span className="text-xs font-extrabold text-slate-300 tabular-nums">
            {Math.floor(live.session_elapsed_sec / 60)}/{Math.floor(live.session_limit_sec / 60)}m
          </span>
        </div>
      </div>

      <div className="p-5 bg-white space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: '#D1FAE5' }}>
            <div className="text-xl font-extrabold text-[#065F46] tabular-nums">{focusPct}%</div>
            <div className="text-xs font-bold text-[#047857]">{t.trayFocus}</div>
          </div>
          <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: '#E2E8F0' }}>
            <div className="text-xl font-extrabold text-[#151D2E] tabular-nums">
              {live.today_violations}
            </div>
            <div className="text-xs font-bold text-slate-600">{t.trayViolation}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onPause15m}
            className="py-2 rounded-full text-xs font-extrabold bg-[#F3F6FB] text-[#151D2E] hover:bg-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <PauseIcon className="w-3.5 h-3.5" />
            {live.mode === 'paused' ? t.trayResume : '15m'}
          </button>
          <button
            onClick={onStartRest}
            className="py-2 rounded-full text-xs font-extrabold bg-[#F3F6FB] text-[#151D2E] hover:bg-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <ClockIcon className="w-3.5 h-3.5" />
            {t.trayRest}
          </button>
        </div>
      </div>

      <div
        className="p-3.5 grid grid-cols-2 gap-2.5"
        style={{ background: 'linear-gradient(135deg, #4C6BFF, #6C7CFF)' }}
      >
        <button
          onClick={onOpenOverview}
          className="py-2 rounded-full text-xs font-extrabold bg-white text-[#151D2E] cursor-pointer shadow-sm"
        >
          {t.navOverview}
        </button>
        <button
          onClick={onOpenReport}
          className="py-2 rounded-full text-xs font-extrabold bg-white/25 text-white cursor-pointer"
        >
          {t.navReport}
        </button>
      </div>
    </div>
  );
};
