import path from 'node:path';
const root = process.cwd();
export const env = {
  get databaseUrl() { return process.env.DATABASE_URL ?? 'postgres://garak:garak@127.0.0.1:5432/garak'; },
  get siteUrl() { return (process.env.SITE_URL ?? 'http://localhost:3100').replace(/\/$/, ''); },
  /** NAS 공유 지점. VPS에서는 garak/web 이하를 읽기 전용으로 연결한다. */
  get nasRoot() { return path.resolve(/* turbopackIgnore: true */ root, process.env.NAS_ROOT ?? 'data/nas/garak'); },
  /** NAS가 실제로 연결됐는지 알아보는 파일 이름. 비우면 폴더만 확인한다. */
  get nasMarker() { return process.env.NAS_MARKER ?? ''; },
  get cacheRoot() { return path.resolve(/* turbopackIgnore: true */ root, process.env.MEDIA_CACHE_ROOT ?? 'data/cache'); },
  get inboxRoot() { return path.resolve(/* turbopackIgnore: true */ root, process.env.INBOX_ROOT ?? 'data/inbox'); },
  get cacheMaxBytes() { return Number(process.env.MEDIA_CACHE_MAX_MB ?? 2048) * 1024 * 1024; },
  get nasTimeoutMs() { return Number(process.env.NAS_TIMEOUT_MS ?? 4000); },
  get minFreeBytes() { return Number(process.env.NAS_MIN_FREE_GB ?? 5) * 1024 ** 3; },
  get oidcIssuer() { return process.env.NUNI_ID_ISSUER ?? 'https://id.nuni.co.kr'; },
  get oidcClientId() { return process.env.NUNI_ID_CLIENT_ID ?? ''; },
  get oidcClientSecret() { return process.env.NUNI_ID_CLIENT_SECRET ?? ''; },
  get adminSubs() { return (process.env.ADMIN_SUBS ?? '').split(',').map(s => s.trim()).filter(Boolean); },
  get adminLinkEnabled() { return process.env.ADMIN_LINK_ENABLED === '1'; },
  get youtubeApiKey() { return process.env.YOUTUBE_API_KEY ?? ''; },
  get youtubeApiBase() { return process.env.YOUTUBE_API_BASE ?? 'https://www.googleapis.com/youtube/v3'; },
  /** 키 없이 열려 있는 공식 채널 피드와 oEmbed. 새 영상 후보와 재생 가능 여부만 읽는다. */
  get youtubeFeedBase() { return process.env.YOUTUBE_FEED_BASE ?? 'https://www.youtube.com/feeds/videos.xml'; },
  get youtubeOembedBase() { return process.env.YOUTUBE_OEMBED_BASE ?? 'https://www.youtube.com/oembed'; },
  get youtubeTokenUrl() { return process.env.YOUTUBE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token'; },
  get youtubeOAuth() {
    const { YOUTUBE_OAUTH_CLIENT_ID: id, YOUTUBE_OAUTH_CLIENT_SECRET: secret, YOUTUBE_OAUTH_REFRESH_TOKEN: refresh } = process.env;
    return id && secret && refresh ? { id, secret, refresh } : null;
  },
  get gugakApiBase() { return process.env.GUGAK_API_BASE ?? 'https://apis.data.go.kr/1371034/GugakAudioService'; },
  get gugakApiKey() { return process.env.GUGAK_API_KEY ?? ''; },
};
