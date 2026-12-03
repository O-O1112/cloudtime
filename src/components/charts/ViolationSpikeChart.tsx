import React from 'react';

interface ViolationSpikeChartProps {
  hourlyCounts: number[];
}

export const ViolationSpikeChart: React.FC<ViolationSpikeChartProps> = ({ hourlyCounts }) => {
  // Compress 24h into 8 x 3-hour blocks for compact spike visualization
  const blocks = Array.from({ length: 8 }, (_, idx) => {
    const start = idx * 3;
    return (hourlyCounts[start] ?? 0) + (hourlyCounts[start + 1] ?? 0) + (hourlyCounts[start + 2] ?? 0);
  });
  const maxVal = Math.max(1, ...blocks);

  return (
    <div className="w-full grid grid-cols-8 gap-1 items-end h-8 pt-1">
      {blocks.map((count, i) => {
        const pct = count === 0 ? 18 : Math.max(30, Math.round((count / maxVal) * 100));
        return (
          <div
            key={i}
            title={`${String(i * 3).padStart(2, '0')}:00-${String(i * 3 + 3).padStart(2, '0')}:00 (${count})`}
            className="rounded-full"
            style={{
              height: `${pct}%`,
              backgroundColor: count > 0 ? '#FB7185' : 'rgba(255,255,255,0.12)',
            }}
          />
        );
      })}
    </div>
  );
};
