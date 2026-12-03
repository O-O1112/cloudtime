import React from 'react';
import { useI18n } from '../../i18n/translations';

interface DualAreaTrendChartProps {
  currentWeek: number[];
  prevWeek: number[];
}

function buildPolyline(series: number[], w = 180, h = 76): string {
  const safe = series.length > 0 ? series : [80, 80, 80, 80, 80, 80, 80];
  return safe
    .map((val, idx) => {
      const x = 4 + (idx * (w - 8)) / Math.max(1, safe.length - 1);
      const y = h - 8 - ((Math.max(0, Math.min(100, val)) / 100) * (h - 18));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const DualAreaTrendChart: React.FC<DualAreaTrendChartProps> = ({
  currentWeek,
  prevWeek,
}) => {
  const { t } = useI18n();
  const latest = currentWeek[currentWeek.length - 1] ?? 100;
  const currLine = buildPolyline(currentWeek);
  const prevLine = buildPolyline(prevWeek);
  const currArea = `${currLine} 176,76 4,76`;

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-white/20">{t.focusCurve}</span>
        <span className="text-xl font-extrabold tabular-nums">{latest}%</span>
      </div>
      <svg viewBox="0 0 180 80" className="w-full h-24 overflow-visible my-1">
        <polygon points={currArea} fill="rgba(255,255,255,0.22)" />
        <polyline
          points={prevLine}
          fill="none"
          stroke="#5EEAD4"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={currLine}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex justify-between text-xs font-bold text-white/75">
        <span>{t.thisWeek}</span>
        <span>{t.lastWeek}</span>
      </div>
    </div>
  );
};
