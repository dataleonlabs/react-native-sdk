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
    apiKey: 'test-key',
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

    it('_gatewayHeaders includes all required fields', () => {
      service.config.sessionToken = 'tok';
      const h = service._gatewayHeaders;
      expect(h.Authorization).toBe('Bearer tok');
      expect(h['X-Trax']).toBe('test-session');
      expect(h['X-Webview-Version']).toBeDefined();
      expect(h['X-App-Version']).toBe('1.0.1');
    });
  });

  describe('fetchToken', () => {
    it('stores token on success', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ token: 'new-token' }),
      });
      const result = await service.fetchToken();
      expect(service.config.sessionToken).toBe('new-token');
      expect(result.token).toBe('new-token');
    });

    it('calls correct URL', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ token: 't' }),
      });
      await service.fetchToken();
      expect(fetch).toHaveBeenCalledWith(
        'https://inference.eu-west-1.dataleon.ai/token/test-session',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('throws DataleonApiException on non-200', async () => {
      fetch.mockResolvedValueOnce({
        status: 401,
        json: async () => ({ message: 'Unauthorized' }),
      });
      await expect(service.fetchToken()).rejects.toThrow(DataleonApiException);
    });

    it('includes api-key header', async () => {
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ token: 't' }),
      });
      await service.fetchToken();
      const headers = fetch.mock.calls[0][1].headers;
      expect(headers['api-key']).toBe('test-key');
    });

    it('does not overwrite token if response token is empty', async () => {
      service.config.sessionToken = 'old-tok';
      fetch.mockResolvedValueOnce({
        status: 200,
        json: async () => ({ token: '' }),
      });
      await service.fetchToken();
      expect(service.config.sessionToken).toBe('old-tok');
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
});
