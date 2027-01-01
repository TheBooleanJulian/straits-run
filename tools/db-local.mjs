// A throwaway local Postgres for the leaderboard tests and `npm run dev:server`: needs PG_BIN, the folder with initdb and pg_ctl (Postgres 15 or newer).
// Makes .pgdata on first run, starts it on port 54332 (or PG_PORT) and applies db/*.sql. Stop it with: pg_ctl -D .pgdata stop
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const root = resolve(fileURLToPath(import.meta.url), '../..'), bin = process.env.PG_BIN, port = Number(process.env.PG_PORT) || 54332, data = join(root, '.pgdata');
if (!bin) { console.error('Set PG_BIN to the folder that holds initdb and pg_ctl'); process.exit(2); }
const run = (cmd, ...args) => execFileSync(join(bin, cmd), args, { stdio: 'ignore' }), url = (user, db) => `postgres://${user}@127.0.0.1:${port}/${db}`, quiet = { max: 1, onnotice: () => {} };
if (!existsSync(join(data, 'PG_VERSION'))) run('initdb', '-D', data, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--no-locale');
try { run('pg_ctl', '-D', data, 'status'); } catch { run('pg_ctl', '-D', data, '-o', process.platform === 'win32' ? `-p ${port}` : `-p ${port} -k ${data}`, '-l', join(data, 'log'), '-w', 'start'); }
const admin = postgres(url('postgres', 'postgres'), quiet); if (!(await admin`select 1 from pg_database where datname = 'straits_run'`).length) await admin.unsafe('create database straits_run'); await admin.end();
const sql = postgres(url('postgres', 'straits_run'), quiet); for (const f of readdirSync(join(root, 'db')).sort()) await sql.unsafe(readFileSync(join(root, 'db', f), 'utf8')); await sql.unsafe('alter role straits_run_app login'); await sql.end();
// The tests set the stage as the owner, whom row-level security does not hold back, and check what the game can do as its own role.
console.log(`TEST_DATABASE_URL=${url('postgres', 'straits_run')}\nAPP_DATABASE_URL=${url('straits_run_app', 'straits_run')}`);
