/**
 * Feature flags. Every new flag defaults to false.
 * Turn a flag on with its VITE_FEATURE_* environment variable at build time.
 */
const enabled = (value: string | undefined): boolean => value === 'true'

export const featureFlags = {
  conversion: enabled(import.meta.env.VITE_FEATURE_CONVERSION),
  rounding: enabled(import.meta.env.VITE_FEATURE_ROUNDING),
  arithmetic: enabled(import.meta.env.VITE_FEATURE_ARITHMETIC),
  playground: enabled(import.meta.env.VITE_FEATURE_PLAYGROUND),
}
