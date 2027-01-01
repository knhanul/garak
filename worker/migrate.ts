import fs from 'node:fs/promises';
import path from 'node:path';
import { q, tx } from '../lib/db.ts';
export async function migrate() {
  await q('create table if not exists schema_migrations(name text primary key, at timestamptz not null default now())');
  const done = new Set((await q('select name from schema_migrations')).map(r => r.name)), dir = path.resolve('db/migrations'), applied: string[] = [];
  for (const f of (await fs.readdir(dir)).filter(f => f.endsWith('.sql')).sort()) if (!done.has(f)) {
    await tx(async c => { await c.query('select pg_advisory_xact_lock(727)'); await c.query(await fs.readFile(path.join(dir, f), 'utf8')); await c.query('insert into schema_migrations(name) values($1)', [f]); });
    applied.push(f);
  }
  return { applied };
}
