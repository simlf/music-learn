/**
 * Build flavour switch. The Android APK (Capacitor shell, see docs/ANDROID.md)
 * is built with `VITE_STANDALONE=1`: the whole app is bundled inside the
 * package and runs from device-local storage, with NO backend at all.
 *
 * Standalone therefore means "never talk to the sync server": no request is
 * ever made, no token is asked for, and nothing is queued for a later upload.
 * The web/PWA build leaves the variable unset and behaves exactly as before.
 *
 * import.meta.env resolves in Vite dev/build AND vitest, like client.ts.
 */
export const STANDALONE: boolean = import.meta.env.VITE_STANDALONE === '1';
