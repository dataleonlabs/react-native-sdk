import { DataleonApiService, DataleonApiException } from '../../src/services/DataleonApiService';
import { DataleonConfig } from '../../src/core/DataleonConfig';

// Mock global fetch
global.fetch = jest.fn();
global.FormData = class {
  constructor() { this._data = {}; }
  append(key, value) { this._data[key] = value; }
};

beforeEach(() => {
  jest.clearAllMocks();
});

function makeConfig(overrides = {}) {
  return new DataleonConfig({
    sessionId: 'test-session',
    token: 'test-token',
    ...overrides,
  });
}

describe('DataleonApiException', () => {
  it('has correct name and statusCode', () => {
    const err = new DataleonApiException('msg', 401);
    expect(err.name).toBe('DataleonApiException');
    expect(err.message).toBe('msg');
    expect(err.statusCode).toBe(401);
  });

  it('formats toString correctly', () => {
    const err = new DataleonApiException('forbidden', 403);
    expect(err.toString()).toBe('DataleonApiException(403): forbidden');
  });

  it('is an instance of Error', () => {
    const err = new DataleonApiException('test', 500);
    expect(err instanceof Error).toBe(true);
  });
});

describe('DataleonApiService', () => {
  let service;

  beforeEach(() => {
    service = new DataleonApiService(makeConfig());
  });

  describe('headers', () => {
    it('_headers includes Authorization', () => {
      service.config.sessionToken = 'tok-123';
      expect(service._headers).toEqual({
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-123',
      });
    });

    it('includes X-Account-Tenant when accountTenant exists', () => {
      service = new DataleonApiService(makeConfig({ accountTenant: 'tenant-123' }));
      expect(service._headers['X-Account-Tenant']).toBe('tenant-123');
      expect(service._gatewayHeaders['X-Account-Tenant']).toBe('tenant-123');
    });

    it('omits X-Account-Tenant when accountTenant is missing', () => {
      expect(service._headers['X-Account-Tenant']).toBeUndefined();
      expect(service._gatewayHeaders['X-Account-Tenant']).toBeUndefined();
    });

    it('_gatewayHeaders includes all required fields', () => {
      service.config.sessionToken = 'tok';
      const h = service._gatewayHeaders;
      expect(h.Authorization).toBe('Bearer tok');
      expect(h['X-Trax']).toBe('test-session');
      expect(h['X-Webview-Version']).toBeDefined();
      expect(h['X-App-Version']).toBe('2.0.1');
    });

    it('_publicHeaders carries no auth, token or session', () => {
      service = new DataleonApiService(makeConfig({ accountTenant: 'tenant-1' }));
      expect(service._publicHeaders).toEqual({
        Accept: 'application/json',
        'X-App-Version': '2.0.1',
        'X-Platform': 'android',
        'X-Webview-Version': '3',
        'X-Webview-Release': '1',
        'X-Account-Tenant': 'tenant-1',
      });
    });
  });

  describe('fetchChartConfig', () => {
    it('GETs the public /config/chart endpoint with public headers', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({ principalColor: '#123456' }) });
      const result = await service.fetchChartConfig();
      expect(result).toEqual({ principalColor: '#123456' });
      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('https://inference.eu-west-1.dataleon.ai/individuals/test-session/config/chart');
      expect(options.method).toBe('GET');
      expect(options.headers.Authorization).toBeUndefined();
      expect(options.headers['X-Trax']).toBeUndefined();
      expect(options.headers['X-Platform']).toBe('android');
    });

    it('returns an empty object for a non-object body', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => [1, 2] });
      expect(await service.fetchChartConfig()).toEqual({});
    });

    it('throws on non-200', async () => {
      fetch.mockResolvedValueOnce({ status: 404, json: async () => ({}) });
      await expect(service.fetchChartConfig()).rejects.toThrow(DataleonApiException);
    });
  });

  describe('downloadBytes', () => {
    it('returns the body bytes', async () => {
      fetch.mockResolvedValueOnce({ status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer });
      expect(Array.from(await service.downloadBytes('https://x/font.ttf'))).toEqual([1, 2, 3]);
    });

    it('throws on failure', async () => {
      fetch.mockResolvedValueOnce({ status: 403 });
      await expect(service.downloadBytes('https://x/font.ttf')).rejects.toThrow(DataleonApiException);
    });
  });

  describe('fetchRequestConfig', () => {
    it('returns config data on success', async () => {
      const mockData = { result: { metadata: {} }, error: false };
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => mockData,
      });
      const result = await service.fetchRequestConfig();
      expect(result).toEqual(mockData);
    });

    it('throws on non-200', async () => {
      fetch.mockResolvedValueOnce({
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });
      await expect(service.fetchRequestConfig()).rejects.toThrow(DataleonApiException);
    });

    it('sends POST with request_id', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({}),
      });
      await service.fetchRequestConfig();
      const body = JSON.parse(fetch.mock.calls[0][1].body);
      expect(body.request_id).toBe('test-session');
    });
  });

  describe('sendCaptureFrame', () => {
    it('sends FormData and returns result', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => JSON.stringify({ ok: true }),
      });
      const result = await service.sendCaptureFrame({
        imageUri: 'file://img.jpg',
        step: 'front',
        document_type: 'id',
        document_country: 'FR',
        language: 'fr',
        session_id: 'test-session',
        screen_w: 375,
        screen_h: 812,
        overlay_x: 10,
        overlay_y: 20,
        overlay_w: 300,
        overlay_h: 200,
      });
      expect(result.ok).toBe(true);
    });

    it('sends the payload as JSON (image base64 + identity fields) when set', async () => {
      fetch.mockResolvedValueOnce({ status: 200, text: async () => '{}' });
      await service.sendCaptureFrame({
        image: 'BASE64DATA', step: 'front', document_type: 'id', document_country: 'FR',
        enabled_document_capture: true, language: 'fr', session_id: 's', screen_w: 1, screen_h: 1,
        overlay_x: 0, overlay_y: 0, overlay_w: 1, overlay_h: 1,
        request_id: 'req-1', account_id: 'acc-1', workspace_id: 'ws-1', mode: 'advanced',
      });
      const opts = fetch.mock.calls[0][1];
      expect(opts.headers['Content-Type']).toBe('application/json');
      const body = JSON.parse(opts.body);
      expect(body.image).toBe('BASE64DATA');
      expect(body.enabled_document_capture).toBe(true);
      expect(body.request_id).toBe('req-1');
      expect(body.account_id).toBe('acc-1');
      expect(body.workspace_id).toBe('ws-1');
      expect(body.mode).toBe('advanced');
    });

    it('sends only the fields present in the payload (no field injection)', async () => {
      fetch.mockResolvedValueOnce({ status: 200, text: async () => '{}' });
      await service.sendCaptureFrame({
        image: 'BASE64DATA', step: 'front', document_type: 'id', document_country: '',
        language: 'fr', session_id: 's', screen_w: 1, screen_h: 1,
        overlay_x: 0, overlay_y: 0, overlay_w: 1, overlay_h: 1,
      });
      const body = JSON.parse(fetch.mock.calls[0][1].body);
      expect(body).not.toHaveProperty('request_id');
      expect(body).not.toHaveProperty('mode');
    });

    it('throws on error status', async () => {
      fetch.mockResolvedValueOnce({
        status: 400,
        text: async () => '',
      });
      await expect(service.sendCaptureFrame({
        imageUri: 'f', step: 's', document_type: 'd',
        document_country: 'c', language: 'l', session_id: 'i',
        screen_w: 0, screen_h: 0, overlay_x: 0, overlay_y: 0, overlay_w: 0, overlay_h: 0,
      })).rejects.toThrow('Failed to send capture frame');
    });

    it.each([400, 403, 500])('returns the API error body on HTTP %i', async (code) => {
      fetch.mockResolvedValueOnce({
        status: code,
        text: async () => JSON.stringify({
          status: 'error', message: 'Missing fields: step', details: { reason: 'missing_fields' },
        }),
      });
      const result = await service.sendCaptureFrame({
        imageUri: 'f', step: 's', document_type: 'd',
        document_country: 'c', language: 'l', session_id: 'i',
        screen_w: 0, screen_h: 0, overlay_x: 0, overlay_y: 0, overlay_w: 0, overlay_h: 0,
      });
      expect(result.status).toBe('error');
      expect(result.details).toEqual({ reason: 'missing_fields' });
    });

    it.each([
      ['an old ko body', JSON.stringify({ status: 'ko' })],
      ['an HTML gateway page', '<html>502 Bad Gateway</html>'],
    ])('still throws on HTTP error with %s', async (_label, body) => {
      fetch.mockResolvedValueOnce({ status: 502, text: async () => body });
      await expect(service.sendCaptureFrame({
        imageUri: 'f', step: 's', document_type: 'd',
        document_country: 'c', language: 'l', session_id: 'i',
        screen_w: 0, screen_h: 0, overlay_x: 0, overlay_y: 0, overlay_w: 0, overlay_h: 0,
      })).rejects.toThrow('Failed to send capture frame');
    });

    it('returns empty object for empty response', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => '',
      });
      const result = await service.sendCaptureFrame({
        imageUri: 'f', step: 's', document_type: 'd',
        document_country: 'c', language: 'l', session_id: 'i',
        screen_w: 0, screen_h: 0, overlay_x: 0, overlay_y: 0, overlay_w: 0, overlay_h: 0,
      });
      expect(result).toEqual({});
    });
  });

  describe('generateSignedUploadUrl', () => {
    it('sends correct payload', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ url: 'https://s3/signed' }),
      });
      const result = await service.generateSignedUploadUrl({
        objectName: 'doc.jpg',
        contentType: 'image/jpeg',
      });
      expect(result.url).toBe('https://s3/signed');
    });

    it('throws on error', async () => {
      fetch.mockResolvedValueOnce({ status: 403 });
      await expect(service.generateSignedUploadUrl({
        objectName: 'x',
        contentType: 'y',
      })).rejects.toThrow(DataleonApiException);
    });
  });

  describe('uploadBytesToSignedUrl', () => {
    it('strips query params from signed URL', async () => {
      fetch
        .mockResolvedValueOnce({ blob: async () => new Blob() }) // file read
        .mockResolvedValueOnce({ status: 200 }); // PUT
      const result = await service.uploadBytesToSignedUrl({
        fileUri: 'file://doc.jpg',
        signedUrl: 'https://s3/doc.jpg?Expires=123&Sig=abc',
        contentType: 'image/jpeg',
      });
      expect(result).toBe('https://s3/doc.jpg');
    });

    it('strips generic query params', async () => {
      fetch
        .mockResolvedValueOnce({ blob: async () => new Blob() })
        .mockResolvedValueOnce({ status: 200 });
      const result = await service.uploadBytesToSignedUrl({
        fileUri: 'file://x',
        signedUrl: 'https://s3/x?token=abc',
        contentType: 'image/jpeg',
      });
      expect(result).toBe('https://s3/x');
    });

    it('returns full URL if no query params', async () => {
      fetch
        .mockResolvedValueOnce({ blob: async () => new Blob() })
        .mockResolvedValueOnce({ status: 200 });
      const result = await service.uploadBytesToSignedUrl({
        fileUri: 'file://x',
        signedUrl: 'https://s3/clean-url',
        contentType: 'image/jpeg',
      });
      expect(result).toBe('https://s3/clean-url');
    });

    it('throws on upload failure', async () => {
      fetch
        .mockResolvedValueOnce({ blob: async () => new Blob() })
        .mockResolvedValueOnce({ status: 500 });
      await expect(service.uploadBytesToSignedUrl({
        fileUri: 'file://x',
        signedUrl: 'https://s3/x',
        contentType: 'image/jpeg',
      })).rejects.toThrow('Failed to upload file to signed url');
    });
  });

  describe('submitStep', () => {
    it('posts step data', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ success: true }),
      });
      const result = await service.submitStep({ stepName: 'document', data: { type: 'id' } });
      expect(result.success).toBe(true);
    });

    it('accepts 201 status', async () => {
      fetch.mockResolvedValueOnce({
        status: 201,
        json: async () => ({ created: true }),
      });
      const result = await service.submitStep({ stepName: 'doc', data: {} });
      expect(result.created).toBe(true);
    });

    it('throws on error status', async () => {
      fetch.mockResolvedValueOnce({ status: 422 });
      await expect(service.submitStep({ stepName: 'doc', data: {} })).rejects.toThrow(DataleonApiException);
    });
  });

  describe('uploadFile', () => {
    it('sends FormData', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ uploaded: true }),
      });
      const result = await service.uploadFile({
        stepName: 'document',
        fieldName: 'front',
        fileUri: 'file://img.jpg',
        fileName: 'front.jpg',
      });
      expect(result.uploaded).toBe(true);
    });

    it('throws on error', async () => {
      fetch.mockResolvedValueOnce({ status: 500 });
      await expect(service.uploadFile({
        stepName: 's', fieldName: 'f', fileUri: 'u', fileName: 'n',
      })).rejects.toThrow(DataleonApiException);
    });
  });

  describe('completeSession', () => {
    it('completes successfully', async () => {
      fetch.mockResolvedValueOnce({ status: 200 });
      await expect(service.completeSession()).resolves.toBeUndefined();
    });

    it('throws on error', async () => {
      fetch.mockResolvedValueOnce({ status: 500 });
      await expect(service.completeSession()).rejects.toThrow(DataleonApiException);
    });
  });

  describe('getSession', () => {
    it('returns parsed session', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ id: 'sess-1', status: 'active' }),
      });
      const session = await service.getSession();
      expect(session.id).toBe('sess-1');
      expect(session.status).toBe('active');
    });

    it('throws on non-200', async () => {
      fetch.mockResolvedValueOnce({ status: 404 });
      await expect(service.getSession()).rejects.toThrow(DataleonApiException);
    });
  });

  describe('applyRequestService', () => {
    it('posts and returns JSON', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => JSON.stringify({ done: true }),
      });
      const result = await service.applyRequestService({
        path: '/custom/path',
        data: { key: 'val' },
      });
      expect(result.done).toBe(true);
    });

    it('returns empty object for empty response', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => '',
      });
      const result = await service.applyRequestService({
        path: '/x',
        data: {},
      });
      expect(result).toEqual({});
    });

    it('throws on error status', async () => {
      fetch.mockResolvedValueOnce({ status: 400 });
      await expect(service.applyRequestService({
        path: '/x',
        data: {},
      })).rejects.toThrow(DataleonApiException);
    });

    it('sends string data as-is', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => '{}',
      });
      await service.applyRequestService({ path: '/x', data: 'raw-string' });
      expect(fetch.mock.calls[0][1].body).toBe('raw-string');
    });
  });

  describe('submitFinishedDocuments', () => {
    it('calls applyRequestService with correct path', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        text: async () => '{}',
      });
      await service.submitFinishedDocuments({ docs: [] });
      expect(fetch.mock.calls[0][0]).toContain('/verifications/finished');
    });
  });

  describe('dispose', () => {
    it('is a no-op and does not throw', () => {
      expect(() => service.dispose()).not.toThrow();
    });
  });

  // -------------------------------------------------------------------------
  // NC-06 — _fetch helper with AbortController timeout
  // -------------------------------------------------------------------------

  describe('_fetch — NC-06', () => {
    it('delegates to global fetch and returns response', async () => {
      fetch.mockResolvedValueOnce({ status: 200 });
      const result = await service._fetch('https://example.com', { method: 'GET' });
      expect(fetch).toHaveBeenCalledWith(
        'https://example.com',
        expect.objectContaining({ method: 'GET', signal: expect.anything() }),
      );
      expect(result.status).toBe(200);
    });

    it('passes an AbortSignal to fetch', async () => {
      fetch.mockResolvedValueOnce({ status: 200 });
      await service._fetch('https://example.com', {});
      const callOptions = fetch.mock.calls[0][1];
      expect(callOptions.signal).toBeDefined();
      expect(typeof callOptions.signal.aborted).toBe('boolean');
    });

    it('clears the timeout when fetch resolves', async () => {
      fetch.mockResolvedValueOnce({ status: 200 });
      const clearSpy = jest.spyOn(global, 'clearTimeout');
      await service._fetch('https://example.com', {});
      expect(clearSpy).toHaveBeenCalled();
      clearSpy.mockRestore();
    });

    it('propagates fetch errors', async () => {
      fetch.mockRejectedValueOnce(new Error('Network error'));
      await expect(service._fetch('https://example.com', {})).rejects.toThrow('Network error');
    });

    it('clears the timeout even when fetch rejects', async () => {
      fetch.mockRejectedValueOnce(new Error('fail'));
      const clearSpy = jest.spyOn(global, 'clearTimeout');
      await service._fetch('https://example.com', {}).catch(() => {});
      expect(clearSpy).toHaveBeenCalled();
      clearSpy.mockRestore();
    });
  });

  // -------------------------------------------------------------------------
  // NC-08 — uploadFile contentType whitelist
  // -------------------------------------------------------------------------

  describe('uploadFile contentType whitelist — NC-08', () => {
    it('passes through image/jpeg', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.uploadFile({
        stepName: 'doc', fieldName: 'front',
        fileUri: 'file://a.jpg', fileName: 'a.jpg', contentType: 'image/jpeg',
      });
      expect(fetch.mock.calls[0][1].body._data.front.type).toBe('image/jpeg');
    });

    it('passes through image/png', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.uploadFile({
        stepName: 'doc', fieldName: 'front',
        fileUri: 'file://a.png', fileName: 'a.png', contentType: 'image/png',
      });
      expect(fetch.mock.calls[0][1].body._data.front.type).toBe('image/png');
    });

    it('passes through application/pdf', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.uploadFile({
        stepName: 'doc', fieldName: 'file',
        fileUri: 'file://a.pdf', fileName: 'a.pdf', contentType: 'application/pdf',
      });
      expect(fetch.mock.calls[0][1].body._data.file.type).toBe('application/pdf');
    });

    it('falls back to image/jpeg for disallowed contentType', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.uploadFile({
        stepName: 'doc', fieldName: 'front',
        fileUri: 'file://a.html', fileName: 'a.html', contentType: 'text/html',
      });
      expect(fetch.mock.calls[0][1].body._data.front.type).toBe('image/jpeg');
    });

    it('defaults to image/jpeg when contentType is not provided', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.uploadFile({
        stepName: 'doc', fieldName: 'front', fileUri: 'file://a.jpg', fileName: 'a.jpg',
      });
      expect(fetch.mock.calls[0][1].body._data.front.type).toBe('image/jpeg');
    });
  });

  // -------------------------------------------------------------------------
  // fetchContentsConfig — previously uncovered
  // -------------------------------------------------------------------------

  describe('fetchContentsConfig', () => {
    it('returns parsed body on 200', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({ fr: { key: 'val' } }) });
      const result = await service.fetchContentsConfig();
      expect(result.fr.key).toBe('val');
    });

    it('returns empty object on non-200', async () => {
      fetch.mockResolvedValueOnce({ status: 404 });
      const result = await service.fetchContentsConfig();
      expect(result).toEqual({});
    });

    it('returns empty object when response body is not an object', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => null });
      const result = await service.fetchContentsConfig();
      expect(result).toEqual({});
    });

    it('returns empty object on network error', async () => {
      fetch.mockRejectedValueOnce(new Error('Network error'));
      const result = await service.fetchContentsConfig();
      expect(result).toEqual({});
    });
  });

  // -------------------------------------------------------------------------
  // generateSignedGetUrl — previously uncovered
  // -------------------------------------------------------------------------

  describe('generateSignedGetUrl', () => {
    it('returns signed URL object on success', async () => {
      fetch.mockResolvedValueOnce({
        status: 200, json: async () => ({ url: 'https://s3.signed/file', expiresIn: 3600 }),
      });
      const result = await service.generateSignedGetUrl({ objectName: 'file.jpg', bucket: 'my-bucket' });
      expect(result.url).toBe('https://s3.signed/file');
    });

    it('throws DataleonApiException on error status', async () => {
      fetch.mockResolvedValueOnce({ status: 403 });
      await expect(service.generateSignedGetUrl({ objectName: 'file.jpg' }))
        .rejects.toThrow(DataleonApiException);
    });

    it('uses empty string when bucket is not provided', async () => {
      fetch.mockResolvedValueOnce({ status: 200, json: async () => ({}) });
      await service.generateSignedGetUrl({ objectName: 'file.jpg' });
      const body = JSON.parse(fetch.mock.calls[0][1].body);
      expect(body.bucket).toBe('');
    });
  });
});
