let _sslFetch;

function loadSslPinning() {
  if (_sslFetch !== undefined) return _sslFetch;
  try {
    const mod = require('react-native-ssl-pinning');
    _sslFetch = mod.fetch ?? null;
  } catch (_) {
    _sslFetch = null;
  }
  return _sslFetch;
}

/**
 * Returns a pinned-fetch function if react-native-ssl-pinning is installed
 * and certNames is a non-empty array, otherwise returns null.
 *
 * Each name in certNames must match a DER certificate file bundled in the
 * native app (without extension):
 *   iOS  → <name>.cer inside the app bundle
 *   Android → <name>.cer in res/raw/
 *
 * @param {string[]|null} certNames
 * @returns {((url: string, options?: object) => Promise<Response>)|null}
 */
export function createPinnedFetch(certNames) {
  if (!Array.isArray(certNames) || certNames.length === 0) return null;
  const sslFetch = loadSslPinning();
  if (!sslFetch) return null;
  return (url, options = {}) =>
    sslFetch(url, { ...options, sslPinning: { certs: certNames } });
}
