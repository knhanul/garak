import type { NextConfig } from 'next';
const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://www.youtube.com`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com", "font-src 'self'", "media-src 'self' blob:", "connect-src 'self' blob:" + (dev ? ' ws:' : ''),
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com", "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self' https://id.nuni.co.kr", "object-src 'none'",
].join('; ');
const config: NextConfig = {
  poweredByHeader: false, agentRules: false, reactStrictMode: true, output: 'standalone', serverExternalPackages: ['pg'], devIndicators: false, experimental: { agentUpgrade: false },
  outputFileTracingExcludes: { '*': ['data/**', 'docs/**', 'tests/**'] },
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' }] },
      { source: '/photos/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};
export default config;
