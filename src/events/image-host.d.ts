// Types for image-host.js. Keep in step with it.

export declare const EVENT_IMAGE_HOST: string;
export declare const EVENT_IMAGE_PATH_PREFIX: string;

export interface EventImageRemotePattern {
  readonly protocol: 'https';
  readonly hostname: string;
  readonly port: '';
  readonly pathname: string;
  readonly search: '';
}

export declare const EVENT_IMAGE_REMOTE_PATTERN: EventImageRemotePattern;

/** `EVENT_IMAGE_BASE_URLS`: more places event images may come from, comma-separated. */
export declare const EVENT_IMAGE_BASE_URLS_ENV: string;

type EventImageEnv = Readonly<Record<string, string | undefined>>;

/** Defaults to process.env. Throws when the setting is malformed. */
export declare function eventImageRemotePatterns(env?: EventImageEnv): EventImageRemotePattern[];

/** Defaults to process.env. Throws when the setting is malformed. */
export declare function eventImageOrigins(env?: EventImageEnv): string[];

export declare function isAllowedEventImageUrl(value: unknown, env?: EventImageEnv): value is string;
