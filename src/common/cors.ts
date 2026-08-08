import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

/**
 * CORS for every service on the platform.
 *
 * **This cannot be switched off, even for local development.** Every call
 * carries a custom auth header — `authorization`, `x-admin-key`,
 * `x-session-token` — and a custom header makes the browser send a preflight
 * `OPTIONS` first. With CORS disabled that preflight 404s, the browser blocks
 * the real request before it leaves, and the app reports a network failure it
 * never actually had.
 *
 * An allowlist rather than `origin: true`: these services hand out device
 * tokens and take payments, and reflecting whatever origin asked is not a
 * safe default to ship.
 *
 * Set `CORS_ORIGINS` to a comma-separated list in any deployed environment.
 * The defaults are the four local frontends.
 */
const LOCAL_FRONTENDS = [
  'http://localhost:5171', // platform-admin (moved from 5176)
  'http://localhost:5173', // pos
  'http://localhost:5174', // kds
  'http://localhost:5175', // back-office
  'http://localhost:5176', // platform-admin (default)
];

export function corsOptions(): CorsOptions {
  const configured = process.env.CORS_ORIGINS?.trim();
  const origin = configured
    ? configured.split(',').map((o) => o.trim()).filter(Boolean)
    : LOCAL_FRONTENDS;

  return {
    origin,
    // Listed explicitly because the browser only sends the ones it was told
    // about, and a missing entry here fails the preflight rather than the call.
    allowedHeaders: ['content-type', 'authorization', 'x-admin-key', 'x-session-token', 'x-device-token'],
    methods: ['GET', 'POST', 'OPTIONS'],
    maxAge: 600,
  };
}

/** The origins in use, for the startup log — so a mismatch is obvious. */
export function corsOriginList(): string[] {
  const options = corsOptions();
  return Array.isArray(options.origin) ? (options.origin as string[]) : [];
}
