// v1(Laravel)の記録を移行ファイルに書き出す。元の DB は読み取り専用で開く。
//   npm run export:v1
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const USER_ID = 2; // user_id = 1 はデモデータなので移さない
const src = fileURLToPath(new URL('../../laravel/database/database.sqlite', import.meta.url));
const outDir = fileURLToPath(new URL('../.migration/', import.meta.url));

const db = new DatabaseSync(src, { readOnly: true });
const rows = db
  .prepare(
    `SELECT w.date, e.name AS exercise, e.category, w.weight, w.reps, w.set_no AS setNo, w.memo, w.created_at AS createdAt
     FROM workouts w JOIN user_exercises e ON e.id = w.exercise_id
     WHERE w.user_id = ? ORDER BY w.date, w.id`,
  )
  .all(USER_ID)
  .map((r) => ({
    ...r,
    date: String(r.date).slice(0, 10),
    memo: r.memo ?? '',
    createdAt: Date.parse(`${String(r.createdAt).replace(' ', 'T')}+09:00`),
  }));
// 照合用の値は、行の集計とは別に SQL で出す
const t = db
  .prepare('SELECT COUNT(*) AS sets, ROUND(SUM(weight * reps), 2) AS volume FROM workouts WHERE user_id = ?')
  .get(USER_ID);
const dates = db
  .prepare('SELECT DISTINCT substr(date, 1, 10) AS d FROM workouts WHERE user_id = ? ORDER BY d')
  .all(USER_ID)
  .map((r) => r.d);
db.close();

mkdirSync(outDir, { recursive: true });
const out = `${outDir}phisilog-v1.json`;
writeFileSync(out, JSON.stringify({ format: 'phisilog-v1', rows, totals: { ...t, dates } }, null, 2));
console.log(`${out}\n  ${t.sets}セット / 総重量 ${t.volume}kg / ${dates[0]} 〜 ${dates.at(-1)}`);
