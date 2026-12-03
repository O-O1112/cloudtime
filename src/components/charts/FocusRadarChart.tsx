import React from 'react';
import { useI18n } from '../../i18n/translations';
import type { RadarScores } from '../../types/models';

interface FocusRadarChartProps {
  radar: RadarScores;
  compact?: boolean;
}

function polarPoint(cx: number, cy: number, radius: number, index: number, total: number): string {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const x = cx + radius * Math.cos(angle);
  const y = cy + radius * Math.sin(angle);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

export const FocusRadarChart: React.FC<FocusRadarChartProps> = ({ radar, compact = false }) => {
  const { t } = useI18n();
  const values = [radar.focus, radar.stability, radar.goal, radar.routine, radar.restraint];
  const labels = t.radarLabels;
  const cx = 70;
  const cy = 65;
  const maxR = 46;

  const outerPoly = [0, 1, 2, 3, 4].map((i) => polarPoint(cx, cy, maxR, i, 5)).join(' ');
  const midPoly = [0, 1, 2, 3, 4].map((i) => polarPoint(cx, cy, maxR * 0.58, i, 5)).join(' ');
  const dataPoly = values
    .map((v, i) => polarPoint(cx, cy, maxR * Math.max(0.15, Math.min(1, v / 100)), i, 5))
    .join(' ');

  return (
    <svg viewBox="0 0 140 130" className={compact ? 'w-22 h-22 shrink-0' : 'w-36 h-32 shrink-0'}>
      <polygon points={outerPoly} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      <polygon points={midPoly} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
      <polygon
        points={dataPoly}
        fill="rgba(45,212,191,0.42)"
        stroke="#5EEAD4"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {!compact &&
        labels.map((label, i) => {
          const [xStr, yStr] = polarPoint(cx, cy, maxR + 12, i, 5).split(',');
          return (
            <text
              key={label}
              x={xStr}
              y={Number(yStr) + 3}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9"
              fontWeight="800"
            >
              {label}
            </text>
          );
        })}
    </svg>
  );
};
