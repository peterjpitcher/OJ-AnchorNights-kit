// Where event images may be loaded from. One source for an app's
// next.config.ts (`images.remotePatterns`) and for the feed, which drops any
// image URL next/image would refuse, so a stray URL becomes a text-only card
// instead of a broken image on the pub TV.
//
// From Cash Bingo (src/lib/events-feed/image-host.ts), as plain JavaScript
// with no imports: next.config.ts loads it at build time, and Node will not
// strip types from a file inside node_modules. Types live in image-host.d.ts.

/** The management app's Supabase project, which hosts the event artwork. Always allowed. */
export const EVENT_IMAGE_HOST = 'tfcasgxopxegwrabvwat.supabase.co';

/** The public event-images bucket; nothing else on that host is allowed by default. */
export const EVENT_IMAGE_PATH_PREFIX = '/storage/v1/object/public/event-images/';

/**
 * The setting that allows more places: comma-separated https folder addresses,
 * for example `https://files.example.com/storage/v1/object/public/pictures/`.
 * Optional and not secret. next.config.ts reads it at build time and the feed
 * at run time, so a change needs a redeploy. It adds to the default above.
 */
export const EVENT_IMAGE_BASE_URLS_ENV = 'EVENT_IMAGE_BASE_URLS';

const DEFAULT_BASE = Object.freeze({ hostname: EVENT_IMAGE_HOST, pathPrefix: EVENT_IMAGE_PATH_PREFIX });

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function isPlainHttps(url) {
  return url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === '';
}

/** One entry of the setting, or null. A bare host is refused, and so is a wildcard: next/image would treat it as a pattern. */
function parseBase(entry) {
  const url = parseUrl(entry);
  if (!url || !isPlainHttps(url) || url.search !== '' || url.hash !== '') return null;
  if (url.pathname === '/' || /[*?[\](){}!]/.test(entry)) return null;
  return { hostname: url.hostname, pathPrefix: url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/` };
}

/** The setting's entries; `bad` holds the position (from 1) of each one that cannot be used. */
function readBases(env) {
  const entries = (env[EVENT_IMAGE_BASE_URLS_ENV] ?? '').split(',').map((entry) => entry.trim()).filter(Boolean);
  const bases = [DEFAULT_BASE];
  const bad = [];
  entries.forEach((entry, index) => {
    const base = parseBase(entry);
    if (!base) bad.push(index + 1);
    else if (!bases.some((known) => known.hostname === base.hostname && known.pathPrefix === base.pathPrefix)) bases.push(base);
  });
  return { bases, bad };
}

function processEnv() {
  return typeof process === 'undefined' || !process.env ? {} : process.env;
}

function toPattern({ hostname, pathPrefix }) {
  return Object.freeze({ protocol: 'https', hostname, port: '', pathname: `${pathPrefix}**`, search: '' });
}

/** The default place only. Use eventImageRemotePatterns() so the setting counts too. */
export const EVENT_IMAGE_REMOTE_PATTERN = toPattern(DEFAULT_BASE);

/**
 * For next.config.ts: `images: { remotePatterns: eventImageRemotePatterns() }`.
 * Exactly what isAllowedEventImageUrl accepts. Throws on a malformed setting,
 * so the build fails instead of the TV losing its artwork.
 */
export function eventImageRemotePatterns(env = processEnv()) {
  const { bases, bad } = readBases(env);
  if (bad.length > 0) {
    throw new Error(
      `${EVENT_IMAGE_BASE_URLS_ENV} entry ${bad.join(', ')} must be an https folder address with a path and no port, query or wildcard.`,
    );
  }
  return bases.map(toPattern);
}

/** The https origins of those places, for an app whose CSP lists image hosts. */
export function eventImageOrigins(env = processEnv()) {
  return [...new Set(eventImageRemotePatterns(env).map(({ hostname }) => `https://${hostname}`))];
}

/**
 * True when the URL is an https image in one of the allowed places, with no
 * port, credentials or query string. A malformed entry in the setting is
 * skipped here (the build has already refused it), so the feed never fails.
 */
export function isAllowedEventImageUrl(value, env = processEnv()) {
  if (typeof value !== 'string') return false;
  const url = parseUrl(value);
  if (!url || !isPlainHttps(url) || url.search !== '') return false;
  return readBases(env).bases.some(
    ({ hostname, pathPrefix }) =>
      url.hostname === hostname && url.pathname.startsWith(pathPrefix) && url.pathname.length > pathPrefix.length,
  );
}
