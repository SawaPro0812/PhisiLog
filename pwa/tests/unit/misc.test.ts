import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addMonths, calendarCells, diffDays, isDateStr, monthsInclusive, prevMonthEnd, todayJst } from '@/domain/date';
import { buildFromV1, parseV1, sameTotals, totalsOfRows, totalsOfSessions, type V1Row } from '@/domain/v1Import';
import { EX } from './helpers';

describe('日付', () => {
  it('日本時間で日付が変わる', () => {
    expect(todayJst(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31');
    expect(todayJst(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });
  it('月またぎの計算', () => {
    expect(prevMonthEnd('2027-03-15')).toBe('2027-02-28');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2027-12', 1)).toBe('2028-01');
    expect(monthsInclusive('2027-01-25', '2027-12-31')).toBe(12);
    expect(diffDays('2026-12-31', '2027-12-31')).toBe(365);
    expect(isDateStr('2027-02-29')).toBe(false);
  });
  it('カレンダーは日曜始まり', () => {
    const c = calendarCells('2027-01');
    expect(c.length % 7).toBe(0);
    expect(c.indexOf('2027-01-01')).toBe(5); // 金曜日
    expect(c.filter(Boolean)).toHaveLength(31);
  });
});

describe('v1 の移行', () => {
  const row = (o: Partial<V1Row>): V1Row => ({
    date: '2026-09-26',
    exercise: 'ダンベルカール',
    category: '腕',
    weight: 13,
    reps: 10,
    setNo: 1,
    memo: '',
    createdAt: 1,
    ...o,
  });
  const file = (rows: V1Row[]) => JSON.stringify({ format: 'phisilog-v1', rows, totals: totalsOfRows(rows) });

  it('同じ日・同じ種目をまとめ、合計が変わらない', () => {
    const d = parseV1(
      file([
        row({}),
        row({ setNo: 2, createdAt: 1 }),
        row({ exercise: 'サイドレイズ', category: '肩', weight: 8.5, createdAt: 2 }),
        row({ exercise: '懸垂', category: '背中', weight: 0, createdAt: 3 }),
      ]),
    );
    const { sessions, newExercises } = buildFromV1(d, EX);
    expect(sessions).toHaveLength(3);
    expect(sessions[0]).toMatchObject({
      id: 'v1-2026-09-26-dumbbell-curl',
      shoulder: null,
      target: null,
      source: 'v1',
    });
    expect(newExercises.map((e) => [e.name, e.bodyPart])).toEqual([['懸垂', 'back']]);
    expect(sameTotals(totalsOfSessions(sessions), d.totals)).toBe(true);
  });
  it('壊れたファイルは受け付けない', () => {
    expect(() => parseV1('{}')).toThrow();
    expect(() => parseV1('x')).toThrow();
    const broken = JSON.parse(file([row({}), row({ setNo: 2 })]));
    broken.rows.pop();
    expect(() => parseV1(JSON.stringify(broken))).toThrow();
  });

  const real = new URL('../../.migration/phisilog-v1.json', import.meta.url);
  it.skipIf(!existsSync(real))('手元の移行ファイル: まとめても合計が変わらず、新しい種目は増えない', () => {
    const data = parseV1(readFileSync(real, 'utf-8'));
    const { sessions, newExercises } = buildFromV1(data, EX);
    expect(newExercises).toEqual([]);
    expect(sameTotals(totalsOfSessions(sessions), data.totals)).toBe(true);
  });
});
