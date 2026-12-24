import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVENT_IMAGE_HOST,
  EVENT_IMAGE_PATH_PREFIX,
  EVENT_IMAGE_REMOTE_PATTERN,
  eventImageOrigins,
  eventImageRemotePatterns,
  isAllowedEventImageUrl,
} from './image-host.js';

const DEFAULT_URL = `https://${EVENT_IMAGE_HOST}${EVENT_IMAGE_PATH_PREFIX}a.webp`;
const EXTRA = 'https://files.example.com/storage/v1/object/public/pictures';
const env = (value?: string): Record<string, string | undefined> => ({ EVENT_IMAGE_BASE_URLS: value });

afterEach(() => vi.unstubAllEnvs());

describe('event image places', () => {
  it('allows only the default bucket when the setting is missing or empty', () => {
    for (const value of [undefined, '', ' , ']) {
      expect(eventImageRemotePatterns(env(value))).toEqual([EVENT_IMAGE_REMOTE_PATTERN]);
      expect(isAllowedEventImageUrl(DEFAULT_URL, env(value))).toBe(true);
      expect(isAllowedEventImageUrl(`${EXTRA}/a.webp`, env(value))).toBe(false);
    }
  });

  it('adds the setting to the default, with or without a closing slash, once each', () => {
    const both = env(`${EXTRA}, ${EXTRA}/`);
    expect(eventImageRemotePatterns(both)).toEqual([
      EVENT_IMAGE_REMOTE_PATTERN,
      { protocol: 'https', hostname: 'files.example.com', port: '', pathname: '/storage/v1/object/public/pictures/**', search: '' },
    ]);
    expect(eventImageOrigins(both)).toEqual([`https://${EVENT_IMAGE_HOST}`, 'https://files.example.com']);
    expect(isAllowedEventImageUrl(DEFAULT_URL, both)).toBe(true);
    expect(isAllowedEventImageUrl(`${EXTRA}/events/a.webp`, both)).toBe(true);
  });

  it.each([
    'http://files.example.com/storage/v1/object/public/pictures/a.webp',
    'https://files.example.com:8443/storage/v1/object/public/pictures/a.webp',
    'https://user:pw@files.example.com/storage/v1/object/public/pictures/a.webp',
    `${EXTRA}/a.webp?token=1`,
    `${EXTRA}/`,
    `${EXTRA}-private/a.webp`,
    `${EXTRA}/../secret/a.webp`,
    'https://other.example.com/storage/v1/object/public/pictures/a.webp',
    'not a url',
    null,
  ])('refuses %s', (url) => {
    expect(isAllowedEventImageUrl(url, env(EXTRA))).toBe(false);
  });

  it.each([
    'files.example.com/pictures',
    'http://files.example.com/pictures/',
    'https://files.example.com',
    'https://files.example.com:8443/pictures/',
    'https://files.example.com/pictures/?a=1',
    'https://*.example.com/pictures/',
    'https://files.example.com/**',
  ])('fails the build on %s, and the feed keeps the default', (bad) => {
    expect(() => eventImageRemotePatterns(env(`${EXTRA},${bad}`))).toThrow('EVENT_IMAGE_BASE_URLS entry 2');
    expect(isAllowedEventImageUrl(DEFAULT_URL, env(bad))).toBe(true);
  });

  it('reads process.env by default', () => {
    vi.stubEnv('EVENT_IMAGE_BASE_URLS', EXTRA);
    expect(isAllowedEventImageUrl(`${EXTRA}/a.webp`)).toBe(true);
    expect(eventImageRemotePatterns()).toHaveLength(2);
  });
});
