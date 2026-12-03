import { describe, expect, it } from 'vitest';
import {
  categoryColor,
  computeRankFromMetrics,
  formatClockMMSS,
  formatDurationShort,
} from '../src/utils/formatters';

describe('CloudTime formatters & report ranking', () => {
  it('formats durations and clocks accurately', () => {
    expect(formatDurationShort(0)).toBe('0m');
    expect(formatDurationShort(125)).toBe('2m');
    expect(formatDurationShort(3665)).toBe('1h 01m');
    expect(formatClockMMSS(2705)).toBe('45:05');
  });

  it('computes evening battle report rank from focus % and violations', () => {
    expect(computeRankFromMetrics(88, 0).rank).toBe('S');
    expect(computeRankFromMetrics(78, 2).rank).toBe('A+');
    expect(computeRankFromMetrics(65, 3).rank).toBe('B');
    expect(computeRankFromMetrics(50, 6).rank).toBe('C');
  });

  it('maps app categories to expected palette colors', () => {
    expect(categoryColor('white')).toBe('#2DD4BF');
    expect(categoryColor('gray')).toBe('#637BFF');
    expect(categoryColor('black')).toBe('#FB7185');
  });
});
