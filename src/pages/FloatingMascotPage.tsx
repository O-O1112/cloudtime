import React, { useEffect, useState } from 'react';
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
  const [backendHovered, setBackendHovered] = useState(false);
  const [dodged, setDodged] = useState(false);

  useEffect(() => {
    const unlisteners: Array<() => void> = [];
    let active = true;
    import('@tauri-apps/api/event')
      .then(async ({ listen }) => {
        const u1 = await listen<boolean>('floating://dodged', (ev) => {
          if (active) setDodged(Boolean(ev.payload));
        });
        const u2 = await listen<boolean>('floating://hovered', (ev) => {
          if (active) setBackendHovered(Boolean(ev.payload));
        });
        if (active) {
          unlisteners.push(u1, u2);
        } else {
          u1();
          u2();
        }
      })
      .catch(() => {
        // Non-Tauri browser preview fallback
      });
    return () => {
      active = false;
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  const remainingSession = Math.max(0, live.session_limit_sec - live.session_elapsed_sec);
  const pillText =
    live.mode === 'resting'
      ? t.floatingRest(formatClockMMSS(live.rest_remaining_sec))
      : live.mode === 'paused'
      ? t.floatingPaused
      : live.smart_grace_active
      ? `+5m ${formatClockMMSS(remainingSession)}`
      : formatClockMMSS(remainingSession);

  const isPassthrough = (settings?.floating_behavior ?? 'passthrough') === 'passthrough';
  const isHovered = hovered || backendHovered;

  return (
    <div
      data-tauri-drag-region
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDoubleClick={onOpenDashboard}
      className={`w-full h-full flex flex-col items-center justify-center bg-transparent select-none cursor-grab active:cursor-grabbing p-1 transition-all duration-300 ${
        dodged
          ? 'opacity-70 scale-90 -rotate-6'
          : isPassthrough
          ? isHovered
            ? 'opacity-65 scale-95'
            : 'opacity-95 scale-100'
          : 'opacity-100 scale-100'
      }`}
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
          isHovered || live.active_category === 'black' || live.mode === 'resting' || live.smart_grace_active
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
