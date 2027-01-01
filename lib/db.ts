import pg from 'pg';
import { env } from './env.ts';
pg.types.setTypeParser(1700, v => Number(v)); // numeric
pg.types.setTypeParser(20, v => Number(v)); // int8
const g = globalThis as unknown as { __garakPool?: pg.Pool };
export const pool = (g.__garakPool ??= new pg.Pool({ connectionString: env.databaseUrl, max: 10 }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function q<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(text, params)).rows as T[];
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function one<T = any>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback'); throw e; }
  finally { c.release(); }
}
