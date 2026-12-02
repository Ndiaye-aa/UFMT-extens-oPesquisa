import { describe, it, expect } from 'vitest';
import * as f from '../../src/utils/format.js';

describe('format', () => {
  it('datas pt-BR em UTC', () => {
    expect(f.formatDate('2027-03-02T12:00:00Z')).toBe('02/03/2027');
    expect(f.formatDayMonth('2027-03-15')).toBe('15/03');
    expect(f.dateBadge('2027-03-18T14:00:00Z')).toEqual({ month: 'MAR', day: '18' });
    expect(f.formatDate(new Date(Date.UTC(2027, 0, 5)))).toBe('05/01/2027');
  });
  it('números', () => {
    expect(f.formatHours(120)).toBe('120 h');
    expect(f.formatHours(0)).toBe('0 h');
    expect(f.formatCoef(6.62)).toBe('6,62');
    expect(f.formatCoef(7.1)).toBe('7,10');
    expect(f.formatPercent(0.917)).toBe('92%');
    expect(f.ordinal(3)).toBe('3º');
  });
});
