export const ESLINT_CACHE_LOCATION = 'node_modules/.cache/eslint/.eslintcache';

// --cache-location alone does not enable the cache: without --cache ESLint lints cold and deletes that file.
export function eslintCacheArgs(options) {
  return [
    ...('cache' in options || 'no-cache' in options ? [] : ['--cache']),
    ...('cache-location' in options ? [] : ['--cache-location', ESLINT_CACHE_LOCATION]),
  ];
}
