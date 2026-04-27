import { DataleonConfig } from '../../src/core/DataleonConfig';

describe('DataleonConfig', () => {
  it('stores sessionId and apiKey', () => {
    const cfg = new DataleonConfig({ sessionId: 'sid-1', apiKey: 'key-1' });
    expect(cfg.sessionId).toBe('sid-1');
    expect(cfg.apiKey).toBe('key-1');
  });

  it('defaults appVersion to 1.0.1', () => {
    const cfg = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
    expect(cfg.appVersion).toBe('1.0.1');
  });

  it('allows custom appVersion', () => {
    const cfg = new DataleonConfig({ sessionId: 's', apiKey: 'k', appVersion: '2.0.0' });
    expect(cfg.appVersion).toBe('2.0.0');
  });

  it('stores optional fields', () => {
    const cfg = new DataleonConfig({
      sessionId: 's',
      apiKey: 'k',
      apiBaseUrl: 'https://custom.api',
      uploadBucket: 'my-bucket',
    });
    expect(cfg.apiBaseUrl).toBe('https://custom.api');
    expect(cfg.uploadBucket).toBe('my-bucket');
  });

  describe('sessionToken', () => {
    it('defaults to sessionId', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', apiKey: 'k' });
      expect(cfg.sessionToken).toBe('abc');
    });

    it('can be set and get', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', apiKey: 'k' });
      cfg.sessionToken = 'new-token';
      expect(cfg.sessionToken).toBe('new-token');
    });

    it('returns custom token instead of sessionId', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', apiKey: 'k' });
      cfg.sessionToken = 'tok';
      expect(cfg.sessionToken).toBe('tok');
      expect(cfg.sessionId).toBe('abc');
    });
  });

  describe('baseUrl', () => {
    it('returns default url when apiBaseUrl is not set', () => {
      const cfg = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
      expect(cfg.baseUrl).toBe('https://inference.eu-west-1.dataleon.ai');
    });

    it('returns default url when apiBaseUrl is empty', () => {
      const cfg = new DataleonConfig({ sessionId: 's', apiKey: 'k', apiBaseUrl: '' });
      expect(cfg.baseUrl).toBe('https://inference.eu-west-1.dataleon.ai');
    });

    it('returns custom apiBaseUrl', () => {
      const cfg = new DataleonConfig({ sessionId: 's', apiKey: 'k', apiBaseUrl: 'https://api.test' });
      expect(cfg.baseUrl).toBe('https://api.test');
    });
  });
});
