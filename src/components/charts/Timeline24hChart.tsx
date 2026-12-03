import React from 'react';
import { useI18n } from '../../i18n/translations';
import type { HourlyBucket } from '../../types/models';
import { formatDurationShort } from '../../utils/formatters';

interface Timeline24hChartProps {
  hourly: HourlyBucket[];
}

export const Timeline24hChart: React.FC<Timeline24hChartProps> = ({ hourly }) => {
  const { t } = useI18n();
  const maxTotal = Math.max(
    60,
    ...hourly.map((h) => h.white_sec + h.gray_sec + h.black_sec),
  );

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-extrabold text-[#151D2E]">24H</span>
        <div className="flex items-center gap-3 text-xs font-bold text-slate-500">
          <span className="flex items-center gap-1">
            <i className="w-2.5 h-2.5 rounded-full bg-[#2DD4BF] inline-block" />{t.legendWhite}
          </span>
          <span className="flex items-center gap-1">
            <i className="w-2.5 h-2.5 rounded-full bg-[#637BFF] inline-block" />{t.legendGray}
          </span>
          <span className="flex items-center gap-1">
            <i className="w-2.5 h-2.5 rounded-full bg-[#FB7185] inline-block" />{t.legendBlack}
          </span>
        </div>
      </div>

      <div
        className="grid gap-1 items-end h-36 pt-2"
        style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
      >
        {hourly.map((b) => {
          const wPct = Math.round((b.white_sec / maxTotal) * 100);
          const gPct = Math.round((b.gray_sec / maxTotal) * 100);
          const kPct = Math.round((b.black_sec / maxTotal) * 100);
          const total = b.white_sec + b.gray_sec + b.black_sec;
          return (
            <div
              key={b.hour}
              title={`${String(b.hour).padStart(2, '0')}:00 (${formatDurationShort(total)})`}
              className="h-full rounded-full bg-slate-100 p-0.5 flex flex-col justify-end gap-0.5 overflow-hidden"
            >
              {kPct > 0 && (
                <div className="w-full rounded-full bg-[#FB7185]" style={{ height: `${Math.max(4, kPct)}%` }} />
              )}
              {gPct > 0 && (
                <div className="w-full rounded-full bg-[#637BFF]" style={{ height: `${Math.max(4, gPct)}%` }} />
              )}
              {wPct > 0 && (
                <div className="w-full rounded-full bg-[#2DD4BF]" style={{ height: `${Math.max(4, wPct)}%` }} />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-xs font-bold text-slate-400 mt-2 tabular-nums">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
    </div>
  );
};
