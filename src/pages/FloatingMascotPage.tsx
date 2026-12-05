import React, { useState } from 'react';
import { MascotCloud } from '../components/MascotCloud';
import { useI18n } from '../i18n/translations';
import type { AppSettings, LiveState } from '../types/models';
import { categoryColor, formatClockMMSS } from '../utils/formatters';

interface FloatingMascotPageProps {
  live: LiveState;
  settings: AppSettings | null;
  onOpenDashboard: () => void;
}

export const FloatingMascotPage: React.FC<FloatingMascotPageProps> = ({
  live,
  settings,
  onOpenDashboard,
}) => {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);

  const remainingSession = Math.max(0, live.session_limit_sec - live.session_elapsed_sec);
  const pillText =
    live.mode === 'resting'
      ? t.floatingRest(formatClockMMSS(live.rest_remaining_sec))
      : live.mode === 'paused'
      ? t.floatingPaused
      : live.smart_grace_active
      ? `+5m ${formatClockMMSS(remainingSession)}`
      : formatClockMMSS(remainingSession);

  return (
    <div
      data-tauri-drag-region
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDoubleClick={onOpenDashboard}
      className="w-full h-full flex flex-col items-center justify-center bg-transparent select-none cursor-grab active:cursor-grabbing p-1"
    >
      <div data-tauri-drag-region className="pointer-events-none">
        <MascotCloud
          mood={live.mascot_mood}
          customImageUrl={settings?.custom_mascot_data_url}
          className="w-24 h-24"
        />
      </div>

      <div
        className={`mt-1 px-3 py-1 rounded-full text-xs font-extrabold shadow-lg flex items-center gap-1.5 transition-all duration-200 ${
          hovered || live.active_category === 'black' || live.mode === 'resting' || live.smart_grace_active
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-1 pointer-events-none'
        }`}
        style={{ backgroundColor: '#151D2E', color: '#FFFFFF' }}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: categoryColor(live.active_category) }}
        />
        <span className="tabular-nums">{pillText}</span>
      </div>
    </div>
  );
};
