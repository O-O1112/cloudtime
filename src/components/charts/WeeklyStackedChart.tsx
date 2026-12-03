import React from 'react';
import { useI18n } from '../../i18n/translations';
import type { DailyTrendRow } from '../../types/models';
import { formatDurationShort } from '../../utils/formatters';

interface WeeklyStackedChartProps {
  trend: DailyTrendRow[];
  title: string;
}

const ZH_TO_EN_DAY: Record<string, string> = {
  一: 'Mon',
  二: 'Tue',
  三: 'Wed',
  四: 'Thu',
  五: 'Fri',
  六: 'Sat',
  日: 'Sun',
};

export const WeeklyStackedChart: React.FC<WeeklyStackedChartProps> = ({ trend, title }) => {
  const { locale, t } = useI18n();
  const maxTotal = Math.max(
    3600,
    ...trend.map((d) => d.white_sec + d.gray_sec + d.black_sec),
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-extrabold text-[#151D2E]">{title}</h3>
        <div className="flex items-center gap-2.5 text-xs font-bold text-slate-500">
          <span className="flex items-center gap-1">
            <i className="w-2 h-2 rounded-full bg-[#2DD4BF] inline-block" />{t.legendWhite}
          </span>
          <span className="flex items-center gap-1">
            <i className="w-2 h-2 rounded-full bg-[#7C8BFF] inline-block" />{t.legendGray}
          </span>
          <span className="flex items-center gap-1">
            <i className="w-2 h-2 rounded-full bg-[#FB7185] inline-block" />{t.legendBlack}
          </span>
        </div>
      </div>

      <div
        className="grid gap-2 items-end h-40"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, trend.length)}, minmax(0, 1fr))` }}
      >
        {trend.map((d) => {
          const wPct = Math.round((d.white_sec / maxTotal) * 100);
          const gPct = Math.round((d.gray_sec / maxTotal) * 100);
          const bPct = Math.round((d.black_sec / maxTotal) * 100);
          const sum = d.white_sec + d.gray_sec + d.black_sec;
          return (
            <div
              key={d.date_key + d.label}
              title={`${d.date_key}: ${formatDurationShort(sum)}`}
              className="flex flex-col items-center gap-1.5 h-full justify-end"
            >
              <div className="w-full max-w-[30px] h-32 rounded-2xl bg-slate-100 p-1 flex flex-col justify-end gap-0.5 overflow-hidden">
                {bPct > 0 && (
                  <div className="w-full rounded-lg bg-[#FB7185]" style={{ height: `${Math.max(4, bPct)}%` }} />
                )}
                {gPct > 0 && (
                  <div className="w-full rounded-lg bg-[#7C8BFF]" style={{ height: `${Math.max(4, gPct)}%` }} />
                )}
                {wPct > 0 && (
                  <div className="w-full rounded-lg bg-[#2DD4BF]" style={{ height: `${Math.max(4, wPct)}%` }} />
                )}
              </div>
              <span className="text-xs font-bold text-slate-500">
                {locale === 'en' ? ZH_TO_EN_DAY[d.label] ?? d.label : d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
