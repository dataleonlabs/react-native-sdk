import { parseDataleonSession } from '../models/Session';

const WEBVIEW_VERSION = '3';
const WEBVIEW_RELEASE = '1';

export class DataleonApiException extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'DataleonApiException';
    this.statusCode = statusCode;
  }

  toString() {
    return `DataleonApiException(${this.statusCode}): ${this.message}`;
  }
}

export class DataleonApiService {
  constructor(config) {
    this.config = config;
  }

  get _headers() {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.config.sessionToken}`,
    };
  }

  get _gatewayHeaders() {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${this.config.sessionToken}`,
      'X-Trax': this.config.sessionId,
      'X-Webview-Version': WEBVIEW_VERSION,
      'X-Webview-Release': WEBVIEW_RELEASE,
      'X-App-Version': this.config.appVersion,
    };
  }

  async fetchToken() {
    const url = `${this.config.baseUrl}/token/${this.config.sessionId}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'api-key': this.config.apiKey,
      },
    });

    if (response.status !== 200) {
      let msg = 'Failed to fetch token';
      try { const b = await response.json(); if (b.message) msg = b.message; } catch {}
      throw new DataleonApiException(msg, response.status);
    }

    const body = await response.json();
    const token = body.token;
    if (token && token.length > 0) {
      this.config.sessionToken = token;
    }
    return body;
  }

  async fetchRequestConfig() {
    const url = `${this.config.baseUrl}/individuals/${this.config.sessionId}/config`;
    const response = await fetch(url, {
      method: 'POST',
      headers: this._gatewayHeaders,
      body: JSON.stringify({ request_id: this.config.sessionId }),
    });

    if (response.status !== 200) {
      let msg = 'Failed to fetch request config';
      try { const b = await response.json(); if (b.message) msg = b.message; } catch {}
      throw new DataleonApiException(msg, response.status);
    }

    return await response.json();
  }

  async applyRequestService(params) {
    const url = `${this.config.baseUrl}${params.path}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...this._gatewayHeaders,
        ...(params.headers ?? {}),
      },
      body: typeof params.data === 'string' ? params.data : JSON.stringify(params.data),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException(
        `Failed to apply request service for ${params.path}`,
        response.status,
      );
    }

    const text = await response.text();
    if (!text) return {};
    return JSON.parse(text);
  }

  async sendCaptureFrame(payload) {
    const url = `${this.config.baseUrl}/individuals/${this.config.sessionId}/capture`;

    const formData = new FormData();
    formData.append('image', {
      uri: payload.imageUri,
      type: 'image/jpeg',
      name: 'capture.jpg',
    });
    formData.append('step', payload.step);
    formData.append('document_type', payload.document_type);
    formData.append('document_country', payload.document_country);
    formData.append('language', payload.language);
    formData.append('session_id', payload.session_id);
    formData.append('screen_w', String(payload.screen_w));
    formData.append('screen_h', String(payload.screen_h));
    formData.append('overlay_x', String(payload.overlay_x));
    formData.append('overlay_y', String(payload.overlay_y));
    formData.append('overlay_w', String(payload.overlay_w));
    formData.append('overlay_h', String(payload.overlay_h));

    const headers = { ...this._gatewayHeaders };
    delete headers['Content-Type']; // let fetch set multipart boundary

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException('Failed to send capture frame', response.status);
    }

    const text = await response.text();
    if (!text) return {};
    return JSON.parse(text);
  }

  async generateSignedUploadUrl(params) {
    const url = `${this.config.baseUrl}/generate-signed-url`;
    const response = await fetch(url, {
      method: 'POST',
      headers: this._gatewayHeaders,
      body: JSON.stringify({
        key: params.objectName,
        content_type: params.contentType,
        acl: params.acl ?? 'private',
        type: 'PUT',
        bucket: params.bucket ?? this.config.uploadBucket ?? '',
      }),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException('Failed to generate signed upload url', response.status);
    }

    return await response.json();
  }

  async uploadBytesToSignedUrl(params) {
    // Read local file as blob, then PUT raw bytes to S3 (no FormData — S3 expects raw body)
    const fileResp = await fetch(params.fileUri);
    const blob = await fileResp.blob();

    const response = await fetch(params.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': params.contentType },
      body: blob,
    });

    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException('Failed to upload file to signed url', response.status);
    }

    const { signedUrl } = params;
    const expiresIndex = signedUrl.indexOf('?Expires');
    if (expiresIndex !== -1) return signedUrl.substring(0, expiresIndex);
    const queryIndex = signedUrl.indexOf('?');
    if (queryIndex !== -1) return signedUrl.substring(0, queryIndex);
    return signedUrl;
  }

  async submitFinishedDocuments(data) {
    return this.applyRequestService({
      path: `/individuals/${this.config.sessionId}/verifications/finished`,
      data,
    });
  }

  async getSession() {
    const url = `${this.config.baseUrl}/api/v1/sessions/${this.config.sessionId}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: this._headers,
    });

    if (response.status !== 200) {
      throw new DataleonApiException('Failed to fetch session', response.status);
    }

    const json = await response.json();
    return parseDataleonSession(json);
  }

  async submitStep(params) {
    const url = `${this.config.baseUrl}/api/v1/sessions/${this.config.sessionId}/steps/${params.stepName}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: this._headers,
      body: JSON.stringify(params.data),
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new DataleonApiException(`Failed to submit step ${params.stepName}`, response.status);
    }

    return await response.json();
  }

  async uploadFile(params) {
    const url = `${this.config.baseUrl}/api/v1/sessions/${this.config.sessionId}/upload`;
    const formData = new FormData();
    formData.append('step', params.stepName);
    formData.append(params.fieldName, {
      uri: params.fileUri,
      name: params.fileName,
      type: 'image/jpeg',
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.sessionToken}`,
      },
      body: formData,
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new DataleonApiException(`Failed to upload file for step ${params.stepName}`, response.status);
    }

    return await response.json();
  }

  async completeSession() {
    const url = `${this.config.baseUrl}/api/v1/sessions/${this.config.sessionId}/complete`;
    const response = await fetch(url, {
      method: 'POST',
      headers: this._headers,
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new DataleonApiException('Failed to complete session', response.status);
    }
  }

  dispose() {
    // No-op for fetch-based implementation
  }
}
