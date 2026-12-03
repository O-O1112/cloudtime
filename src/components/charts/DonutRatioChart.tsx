import React from 'react';
import { useI18n } from '../../i18n/translations';
import type { AppUsageRow } from '../../types/models';
import { categoryColor, formatDurationShort } from '../../utils/formatters';

interface DonutRatioChartProps {
  whiteSec: number;
  graySec: number;
  blackSec: number;
  topApps: AppUsageRow[];
}

export const DonutRatioChart: React.FC<DonutRatioChartProps> = ({
  whiteSec,
  graySec,
  blackSec,
  topApps,
}) => {
  const { t } = useI18n();
  const total = Math.max(1, whiteSec + graySec + blackSec);
  const circ = 289.026;
  const wLen = (whiteSec / total) * circ;
  const gLen = (graySec / total) * circ;
  const bLen = (blackSec / total) * circ;
  const nonBlackPct = Math.round(((whiteSec + graySec) / total) * 100);

  return (
    <div className="flex items-center gap-5 h-full">
      <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
        <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="46" fill="none" stroke="#F1F5F9" strokeWidth="16" />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="16"
            strokeDasharray={`${wLen} ${circ}`}
            strokeDashoffset="0"
          />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#637BFF"
            strokeWidth="16"
            strokeDasharray={`${gLen} ${circ}`}
            strokeDashoffset={-wLen}
          />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#FB7185"
            strokeWidth="16"
            strokeDasharray={`${bLen} ${circ}`}
            strokeDashoffset={-(wLen + gLen)}
          />
        </svg>
        <div className="absolute text-center">
          <div className="text-base font-extrabold text-[#151D2E] tabular-nums">{nonBlackPct}%</div>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 text-xs min-w-0">
        {topApps.slice(0, 4).map((app) => (
          <div key={app.app_name} className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: categoryColor(app.category) }}
            />
            <span className="w-20 font-extrabold text-slate-700 truncate">{app.app_name}</span>
            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(6, Math.round(app.percentage))}%`,
                  backgroundColor: categoryColor(app.category),
                }}
              />
            </div>
            <span className="w-12 text-right font-bold text-slate-500 tabular-nums shrink-0">
              {formatDurationShort(app.duration_sec)}
            </span>
          </div>
        ))}
        {topApps.length === 0 && (
          <div className="text-xs font-bold text-slate-400">{t.noData}</div>
        )}
      </div>
    </div>
  );
};
