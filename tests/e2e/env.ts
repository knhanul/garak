import os from 'node:os';
import path from 'node:path';
const DIR = path.join(os.tmpdir(), 'garak-e2e'), PORT = 3200, MOCK = 3199, URL = `http://localhost:${PORT}`;
export const E2E = { DIR, PORT, MOCK, URL, MOCK_URL: `http://127.0.0.1:${MOCK}`, ENV: { QUIET: '1', DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'postgres://garak:garak@127.0.0.1:5432/garak_e2e', SITE_URL: URL, NAS_ROOT: path.join(DIR, 'nas'), MEDIA_CACHE_ROOT: path.join(DIR, 'cache'), INBOX_ROOT: path.join(DIR, 'inbox'), NAS_MIN_FREE_GB: '0', NAS_TIMEOUT_MS: '800', ADMIN_LINK_ENABLED: '1',
  NUNI_ID_ISSUER: `http://127.0.0.1:${MOCK}`, NUNI_ID_CLIENT_ID: 'garak-test', NUNI_ID_CLIENT_SECRET: 'x', YOUTUBE_API_KEY: 'test-key', YOUTUBE_API_BASE: `http://127.0.0.1:${MOCK}/youtube/v3`, YOUTUBE_TOKEN_URL: `http://127.0.0.1:${MOCK}/token`, YOUTUBE_OAUTH_CLIENT_ID: 'i', YOUTUBE_OAUTH_CLIENT_SECRET: 's', YOUTUBE_OAUTH_REFRESH_TOKEN: 'r' } };
