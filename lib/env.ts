import path from 'node:path';
const root = process.cwd();
/** 관리 화면에서 등록한 키. lib/keys.ts가 DB에서 풀어 채운다. 있으면 서버 파일의 값보다 먼저 쓴다. */
export const stored = new Map<string, string>();
const v = (name: string) => stored.get(name) || process.env[name] || '';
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
  get youtubeApiKey() { return v('YOUTUBE_API_KEY'); },
  get youtubeApiBase() { return process.env.YOUTUBE_API_BASE ?? 'https://www.googleapis.com/youtube/v3'; },
  /** 키 없이 열려 있는 공식 채널 피드와 oEmbed. 새 영상 후보와 재생 가능 여부만 읽는다. */
  get youtubeFeedBase() { return process.env.YOUTUBE_FEED_BASE ?? 'https://www.youtube.com/feeds/videos.xml'; },
  get youtubeOembedBase() { return process.env.YOUTUBE_OEMBED_BASE ?? 'https://www.youtube.com/oembed'; },
  get youtubeTokenUrl() { return process.env.YOUTUBE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token'; },
  get youtubeOAuth() {
    const id = v('YOUTUBE_OAUTH_CLIENT_ID'), secret = v('YOUTUBE_OAUTH_CLIENT_SECRET'), refresh = process.env.YOUTUBE_OAUTH_REFRESH_TOKEN;
    return id && secret && refresh ? { id, secret, refresh } : null;
  },
  /** 누니 국악 공식 채널. 연결한 구글 계정의 채널이 이 값과 다르면 쓰지 않는다. */
  get youtubeChannelId() { return v('YOUTUBE_CHANNEL_ID'); },
  get youtubeOAuthClient() { const id = v('YOUTUBE_OAUTH_CLIENT_ID'), secret = v('YOUTUBE_OAUTH_CLIENT_SECRET'); return id && secret ? { id, secret } : null; },
  get youtubeAuthUrl() { return process.env.YOUTUBE_AUTH_URL ?? 'https://accounts.google.com/o/oauth2/v2/auth'; },
  get youtubeRevokeUrl() { return process.env.YOUTUBE_REVOKE_URL ?? 'https://oauth2.googleapis.com/revoke'; },
  get youtubePushHub() { return process.env.YOUTUBE_PUSH_HUB ?? 'https://pubsubhubbub.appspot.com/subscribe'; },
  get youtubePushSecret() { return process.env.YOUTUBE_PUSH_SECRET ?? ''; },
  get tokenKey() { return process.env.TOKEN_KEY ?? ''; },
  /** 전국 공연. 공연예술통합전산망 */
  get kopisApiKey() { return v('KOPIS_API_KEY'); },
  get kopisApiBase() { return process.env.KOPIS_API_BASE ?? 'http://www.kopis.or.kr/openApi/restful'; },
  /** 국립국악원 공연정보. 주소는 활용신청 뒤 받는 안내에 있다. */
  get gugakShowUrl() { return process.env.GUGAK_SHOW_API_URL ?? ''; },
  get gugakShowKey() { return process.env.GUGAK_SHOW_API_KEY || v('GUGAK_API_KEY'); },
  /** chat/completions 규격을 따르는 공급자. Grok, OpenClaw 등 주소만 바꿔 쓴다. */
  get ai() { const { AI_BASE_URL: base, AI_API_KEY: key, AI_MODEL: model } = process.env; return base && model ? { base: base.replace(/\/$/, ''), key: key ?? '', model } : null; },
  get telegram() { const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env; return token && chat ? { token, chat, base: process.env.TELEGRAM_API_BASE ?? 'https://api.telegram.org' } : null; },
  /** 함께 쓰는 다른 주소. 도메인을 옮기는 동안 두 주소가 같은 서비스를 연다. */
  get siteAliases() { return (process.env.SITE_ALIASES ?? '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(s => /^https?:\/\/[\w.:-]+$/.test(s)); },
  /** 옮겨 갈 새 주소. 값이 있으면 옛 주소에 남은 기록이 있는 이용자에게 옮기는 길을 안내한다. */
  get siteMovedTo() { return (process.env.SITE_MOVED_TO ?? '').replace(/\/$/, ''); },
  get gugakApiBase() { return process.env.GUGAK_API_BASE ?? 'https://apis.data.go.kr/1371034/GugakAudioService'; },
  /** 목록 조회의 전체 주소. 공개 안내에 기능 이름이 없어, 등록하지 않으면 임시 이름을 쓴다. */
  get gugakListUrl() { return v('GUGAK_API_LIST_URL') || `${this.gugakApiBase}/${process.env.GUGAK_API_LIST_OP || 'getAudioList'}`; },
  get gugakApiKey() { return v('GUGAK_API_KEY'); },
};
