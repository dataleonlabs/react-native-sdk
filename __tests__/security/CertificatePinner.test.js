// Controls how the virtual react-native-ssl-pinning module behaves per test.
//   'throw'    → require() throws (module not installed)
//   'no-fetch' → module loads but exposes no fetch
//   <function> → module exposes that function as `fetch`
let mockSslBehavior;

jest.mock(
  'react-native-ssl-pinning',
  () => {
    if (mockSslBehavior === 'throw') throw new Error('not installed');
    if (mockSslBehavior === 'no-fetch') return {};
    return { fetch: mockSslBehavior };
  },
  { virtual: true },
);

describe('CertificatePinner', () => {
  beforeEach(() => {
    jest.resetModules();
    mockSslBehavior = 'throw';
  });

  it('returns null when certNames is not an array', () => {
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');
    expect(createPinnedFetch(null)).toBeNull();
    expect(createPinnedFetch(undefined)).toBeNull();
    expect(createPinnedFetch('cert')).toBeNull();
  });

  it('returns null when certNames is an empty array', () => {
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');
    expect(createPinnedFetch([])).toBeNull();
  });

  it('returns null when react-native-ssl-pinning is not installed', () => {
    mockSslBehavior = 'throw';
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');
    expect(createPinnedFetch(['cert1'])).toBeNull();
  });

  it('returns null when the module loads but exposes no fetch', () => {
    mockSslBehavior = 'no-fetch';
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');
    expect(createPinnedFetch(['cert1'])).toBeNull();
  });

  it('returns a pinned fetch that forwards certs and options', () => {
    const sslFetch = jest.fn(() => Promise.resolve({ ok: true }));
    mockSslBehavior = sslFetch;
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');

    const pinned = createPinnedFetch(['cert1', 'cert2']);
    expect(typeof pinned).toBe('function');

    pinned('https://api.example.com', { method: 'POST' });
    expect(sslFetch).toHaveBeenCalledWith('https://api.example.com', {
      method: 'POST',
      sslPinning: { certs: ['cert1', 'cert2'] },
    });
  });

  it('pinned fetch works with default (omitted) options', () => {
    const sslFetch = jest.fn(() => Promise.resolve({ ok: true }));
    mockSslBehavior = sslFetch;
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');

    const pinned = createPinnedFetch(['cert1']);
    pinned('https://api.example.com');
    expect(sslFetch).toHaveBeenCalledWith('https://api.example.com', {
      sslPinning: { certs: ['cert1'] },
    });
  });

  it('caches the loaded module across calls', () => {
    const sslFetch = jest.fn(() => Promise.resolve({ ok: true }));
    mockSslBehavior = sslFetch;
    const { createPinnedFetch } = require('../../src/security/CertificatePinner');

    expect(createPinnedFetch(['a'])).toBeTruthy();
    // Second call hits the cached `_sslFetch !== undefined` branch
    expect(createPinnedFetch(['b'])).toBeTruthy();
  });
});
