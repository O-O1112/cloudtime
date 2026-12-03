import type { AppCategory } from '../types/models';

export function formatDurationShort(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m`;
}

export function formatClockMMSS(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function computeRankFromMetrics(
  focusPct: number,
  violations: number,
): { rank: string; badgeTitle: string } {
  if (violations === 0 && focusPct >= 80) {
    return { rank: 'S', badgeTitle: '自律大師' };
  }
  if (violations <= 2 && focusPct >= 70) {
    return { rank: 'A+', badgeTitle: '優等生' };
  }
  if (violations <= 4) {
    return { rank: 'B', badgeTitle: '再五分鐘' };
  }
  return { rank: 'C', badgeTitle: '破防警告' };
}

export function categoryColor(cat: AppCategory): string {
  switch (cat) {
    case 'white':
      return '#2DD4BF';
    case 'black':
      return '#FB7185';
    case 'gray':
      return '#637BFF';
  }
}

export function categoryLabel(cat: AppCategory): string {
  switch (cat) {
    case 'white':
      return '白';
    case 'black':
      return '黑';
    case 'gray':
      return '灰';
  }
}
