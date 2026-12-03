import React from 'react';
import { useI18n } from '../../i18n/translations';
import type { AppUsageRow } from '../../types/models';
import { categoryColor } from '../../utils/formatters';

interface TreemapBlocksProps {
  items: AppUsageRow[];
}

export const TreemapBlocks: React.FC<TreemapBlocksProps> = ({ items }) => {
  const { t } = useI18n();
  const slots = [
    'col-span-7 row-span-4',
    'col-span-5 row-span-3',
    'col-span-5 row-span-3',
    'col-span-4 row-span-2',
    'col-span-3 row-span-2',
  ];

  return (
    <div className="flex flex-col justify-between h-full">
      <h3 className="text-sm font-extrabold text-[#151D2E] mb-3">{t.treemapTitle}</h3>
      {items.length === 0 ? (
        <div className="h-40 rounded-2xl bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-400">
          {t.noData}
        </div>
      ) : (
        <div className="grid grid-cols-12 grid-rows-6 gap-2 h-40">
          {items.slice(0, 5).map((item, idx) => {
            const bg =
              idx === 0 && item.category === 'white'
                ? '#5EEAD4'
                : idx === 1 && item.category === 'white'
                ? '#4C6BFF'
                : item.category === 'black'
                ? '#FB7185'
                : idx === 3
                ? '#151D2E'
                : categoryColor(item.category);
            const isLight = bg === '#5EEAD4' || bg === '#2DD4BF';
            return (
              <div
                key={item.app_name}
                className={`${slots[idx]} rounded-2xl p-2.5 flex ${
                  idx >= 3 ? 'flex-row items-center' : 'flex-col'
                } justify-between overflow-hidden`}
                style={{ backgroundColor: bg, color: isLight ? '#064E3B' : '#FFFFFF' }}
              >
                <span className="text-xs font-extrabold truncate">{item.app_name}</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {Math.round(item.percentage)}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
