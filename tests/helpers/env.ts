import os from 'node:os';
import path from 'node:path';
const dir = path.join(os.tmpdir(), `garak-test-${process.pid}`);
Object.assign(process.env, { QUIET: '1', DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://garak:garak@127.0.0.1:5432/garak_test', NAS_ROOT: path.join(dir, 'nas'), MEDIA_CACHE_ROOT: path.join(dir, 'cache'), INBOX_ROOT: path.join(dir, 'inbox'), TEST_DIR: dir, NAS_MIN_FREE_GB: '0', NAS_TIMEOUT_MS: '800', API_RETRY_MS: '5', YOUTUBE_RETRY_MS: '5' });
