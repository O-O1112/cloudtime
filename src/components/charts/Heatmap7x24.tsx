import React from 'react';

interface Heatmap7x24Props {
  matrix: number[][];
}

const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const PALETTE = ['#F1F5F9', '#A7F3D0', '#2DD4BF', '#4C6BFF', '#FB7185'];

export const Heatmap7x24: React.FC<Heatmap7x24Props> = ({ matrix }) => {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-extrabold text-[#151D2E]">7 × 24 熱力圖</h3>
        <div className="flex items-center gap-1">
          {PALETTE.map((c) => (
            <span key={c} className="w-3 h-3 rounded" style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {DAYS.map((day, dIdx) => {
          const row = matrix[dIdx] ?? new Array(24).fill(0);
          return (
            <div key={day} className="flex items-center gap-2">
              <span className="w-3 text-xs font-bold text-slate-400">{day}</span>
              <div
                className="flex-1 grid gap-1"
                style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
              >
                {row.map((lvl, hr) => (
                  <div
                    key={hr}
                    title={`週${day} ${String(hr).padStart(2, '0')}:00`}
                    className="h-3.5 rounded-[4px]"
                    style={{ backgroundColor: PALETTE[lvl] ?? PALETTE[0] }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-xs font-bold text-slate-400 mt-1.5 pl-5 tabular-nums">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
    </div>
  );
};
