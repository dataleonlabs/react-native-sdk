import { DataleonConfig } from '../../src/core/DataleonConfig';

describe('DataleonConfig', () => {
  it('stores sessionId and token', () => {
    const cfg = new DataleonConfig({ sessionId: 'sid-1', token: 'tok-1' });
    expect(cfg.sessionId).toBe('sid-1');
    expect(cfg.token).toBe('tok-1');
  });

  it('defaults customerAssetsBucket to yap-assets-customer', () => {
    const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
    expect(cfg.customerAssetsBucket).toBe('yap-assets-customer');
    expect(new DataleonConfig({ sessionId: 's', token: 't', customerAssetsBucket: 'b' }).customerAssetsBucket).toBe('b');
  });

  it('defaults appVersion to 2.0.1', () => {
    const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
    expect(cfg.appVersion).toBe('2.0.1');
  });

  it('capture loop settings default to 0 ms / 300 images / 3 min', () => {
    const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
    expect(cfg.captureFrameIntervalMs).toBe(0);
    expect(cfg.captureMaxAttempts).toBe(300);
    expect(cfg.captureTimeoutMs).toBe(180000);
  });

  it('capture loop settings can be set by the integration', () => {
    const cfg = new DataleonConfig({
      sessionId: 's', token: 't',
      captureFrameIntervalMs: 500, captureMaxAttempts: 40, captureTimeoutMs: 30000,
    });
    expect(cfg.captureFrameIntervalMs).toBe(500);
    expect(cfg.captureMaxAttempts).toBe(40);
    expect(cfg.captureTimeoutMs).toBe(30000);
  });

  it.each([
    [{ captureMaxAttempts: 0 }],
    [{ captureMaxAttempts: 2.5 }],
    [{ captureTimeoutMs: 0 }],
    [{ captureFrameIntervalMs: -1 }],
  ])('rejects invalid capture setting %p', (extra) => {
    expect(() => new DataleonConfig({ sessionId: 's', token: 't', ...extra })).toThrow();
  });

  it('allows custom appVersion', () => {
    const cfg = new DataleonConfig({ sessionId: 's', token: 't', appVersion: '2.0.0' });
    expect(cfg.appVersion).toBe('2.0.0');
  });

  it('stores optional fields', () => {
    const cfg = new DataleonConfig({
      sessionId: 's',
      token: 't',
      accountTenant: 'tenant-123',
      apiBaseUrl: 'https://custom.api',
      uploadBucket: 'my-bucket',
    });
    expect(cfg.accountTenant).toBe('tenant-123');
    expect(cfg.apiBaseUrl).toBe('https://custom.api');
    expect(cfg.uploadBucket).toBe('my-bucket');
  });

  describe('sessionToken', () => {
    it('returns provided token', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', token: 'tok' });
      expect(cfg.sessionToken).toBe('tok');
    });

    it('can be set and get through alias', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', token: 'old-token' });
      cfg.sessionToken = 'new-token';
      expect(cfg.sessionToken).toBe('new-token');
      expect(cfg.token).toBe('new-token');
    });

    it('keeps sessionId independent from token', () => {
      const cfg = new DataleonConfig({ sessionId: 'abc', token: 'initial' });
      cfg.sessionToken = 'tok';
      expect(cfg.sessionToken).toBe('tok');
      expect(cfg.sessionId).toBe('abc');
    });
  });

  describe('baseUrl', () => {
    it('returns default url when apiBaseUrl is not set', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
      expect(cfg.baseUrl).toBe('https://inference.eu-west-1.dataleon.ai');
    });

    it('returns default url when apiBaseUrl is empty', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: '' });
      expect(cfg.baseUrl).toBe('https://inference.eu-west-1.dataleon.ai');
    });

    it('returns custom apiBaseUrl', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: 'https://api.test' });
      expect(cfg.baseUrl).toBe('https://api.test');
    });
  });

  describe('initialLanguage', () => {
    it('defaults to undefined', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
      expect(cfg.initialLanguage).toBeUndefined();
    });

    it('stores provided initialLanguage', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't', initialLanguage: 'en' });
      expect(cfg.initialLanguage).toBe('en');
    });
  });

  describe('accountTenantHeader', () => {
    it('returns null when accountTenant is not set', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't' });
      expect(cfg.accountTenantHeader).toBeNull();
    });

    it('returns null when accountTenant is empty', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't', accountTenant: '' });
      expect(cfg.accountTenantHeader).toBeNull();
    });

    it('returns trimmed accountTenant when set', () => {
      const cfg = new DataleonConfig({ sessionId: 's', token: 't', accountTenant: '  tenant-x  ' });
      expect(cfg.accountTenantHeader).toBe('tenant-x');
    });
  });

  describe('apiBaseUrl HTTPS validation — NC-01', () => {
    it('accepts https:// URL without throwing', () => {
      expect(
        () => new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: 'https://api.example.com' }),
      ).not.toThrow();
    });

    it('throws for http:// URL', () => {
      expect(
        () => new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: 'http://api.example.com' }),
      ).toThrow('[Dataleon] apiBaseUrl must use HTTPS');
    });

    it('throws for ftp:// URL', () => {
      expect(
        () => new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: 'ftp://api.example.com' }),
      ).toThrow('[Dataleon] apiBaseUrl must use HTTPS');
    });

    it('accepts undefined apiBaseUrl without throwing', () => {
      expect(() => new DataleonConfig({ sessionId: 's', token: 't' })).not.toThrow();
    });

    it('accepts empty string apiBaseUrl without throwing', () => {
      expect(() => new DataleonConfig({ sessionId: 's', token: 't', apiBaseUrl: '' })).not.toThrow();
    });
  });
});
