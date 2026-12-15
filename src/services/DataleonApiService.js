import { Platform } from 'react-native';
import { parseDataleonSession } from '../models/Session';
import { createPinnedFetch } from '../security/CertificatePinner';

const WEBVIEW_VERSION = '3';
const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const WEBVIEW_RELEASE = '1';
/** Garde-fou très large pour les vérifications (pas de coupure à 30 s). */
const APPLY_REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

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

/** Corps `{"status": "error", ...}` d'une réponse HTTP en échec, sinon null. */
async function captureErrorBody(response) {
  try {
    const text = await response.text();
    if (!text) return null;
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)
        && typeof data.status === 'string' && data.status.trim().toLowerCase() === 'error') {
      return data;
    }
  } catch (_) {
    // Corps illisible (HTML de passerelle, texte brut) : erreur réseau.
  }
  return null;
}

export class DataleonApiService {
  constructor(config) {
    this.config = config;
    this._pinnedFetch = createPinnedFetch(config.pinnedCertificates);
  }

  async _fetch(url, options = {}, timeoutMs = 30_000) {
    if (this._pinnedFetch) {
      const timeout = new Promise((_, reject) =>
        setTimeout(
          () => reject(Object.assign(new Error('Network timeout'), { name: 'AbortError' })),
          timeoutMs,
        ),
      );
      return await Promise.race([this._pinnedFetch(url, options), timeout]);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  get _accountTenantHeader() {
    if (
      typeof this.config.accountTenant === 'string' &&
      this.config.accountTenant.trim().length > 0
    ) {
      return { 'X-Account-Tenant': this.config.accountTenant.trim() };
    }
    return {};
  }

  get _headers() {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.config.sessionToken}`,
      ...this._accountTenantHeader,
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
      ...this._accountTenantHeader,
    };
  }

  /** Plateforme d'exécution, envoyée à titre informatif (`X-Platform`). */
  get _platform() {
    return typeof Platform?.OS === 'string' && Platform.OS ? Platform.OS : 'unknown';
  }

  /**
   * En-têtes de l'endpoint public de branding : ni authentification, ni jeton,
   * ni session, seulement des en-têtes informatifs.
   */
  get _publicHeaders() {
    return {
      Accept: 'application/json',
      'X-App-Version': this.config.appVersion,
      'X-Platform': this._platform,
      'X-Webview-Version': WEBVIEW_VERSION,
      'X-Webview-Release': WEBVIEW_RELEASE,
      ...this._accountTenantHeader,
    };
  }

  /**
   * Configuration publique de branding (logo, couleur principale, nom de
   * l'application, langue) utilisée pour peindre l'écran de chargement avant
   * tout appel authentifié.
   */
  async fetchChartConfig() {
    const url = `${this.config.baseUrl}/individuals/${this.config.sessionId}/config/chart`;
    const response = await this._fetch(url, { method: 'GET', headers: this._publicHeaders });

    if (response.status !== 200) {
      throw new DataleonApiException('Failed to fetch chart config', response.status);
    }

    const body = await response.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
    return {};
  }

  async fetchRequestConfig() {
    const url = `${this.config.baseUrl}/individuals/${this.config.sessionId}/config`;
    const response = await this._fetch(url, {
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

  async fetchContentsConfig() {
    const url = `${this.config.baseUrl}/contents-configs/${this.config.sessionId}`;
    try {
      const response = await this._fetch(url, { method: 'GET', headers: this._gatewayHeaders });
      if (response.status === 200) {
        const body = await response.json();
        if (body && typeof body === 'object') return body;
      }
    } catch {}
    return {};
  }

  async generateSignedGetUrl(params) {
    const url = `${this.config.baseUrl}/generate-signed-url`;
    const response = await this._fetch(url, {
      method: 'POST',
      headers: this._gatewayHeaders,
      body: JSON.stringify({
        key: params.objectName,
        type: 'GET',
        bucket: params.bucket ?? this.config.uploadBucket ?? '',
      }),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException('Failed to generate signed GET url', response.status);
    }

    return await response.json();
  }

  async applyRequestService(params) {
    const url = `${this.config.baseUrl}${params.path}`;
    const response = await this._fetch(url, {
      method: 'POST',
      headers: {
        ...this._gatewayHeaders,
        ...(params.headers ?? {}),
      },
      body: typeof params.data === 'string' ? params.data : JSON.stringify(params.data),
      // Comme la webview (axios sans timeout) et Flutter (http sans timeout) :
      // les vérifications globales / save-document peuvent prendre plus de 30 s
      // côté serveur (ex. personal-data-checking ~42 s). Couper à 30 s affichait
      // une erreur alors que le serveur travaillait encore.
    }, APPLY_REQUEST_TIMEOUT_MS);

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

    // Aligné sur le SDK Flutter : l'image part en base64 DANS un corps JSON
    // (champ `image`), pas en multipart/form-data. Sur mobile, l'upload de
    // fichier multipart échoue (capture_network_error) là où le POST JSON
    // passe. Le `payload` contient déjà `image` (base64) et tous les champs.
    // Comme Flutter (http.Client sans timeout de requête) : pas d'abort à 30s.
    // Un backend local lent peut mettre plusieurs dizaines de secondes à valider
    // une image ; seul le timeout d'ÉTAPE (captureTimeoutMs) borne la capture,
    // pas chaque requête. On aligne donc le timeout requête sur captureTimeoutMs.
    const response = await this._fetch(url, {
      method: 'POST',
      headers: this._gatewayHeaders,
      body: JSON.stringify(payload),
    }, this.config.captureTimeoutMs);

    if (response.status < 200 || response.status >= 300) {
      // Contrat de l'API : une requête qu'elle ne peut pas traiter (requête
      // invalide, jeton refusé, panne) répond `{"status": "error", ...}` en
      // 4xx/5xx. La renvoyer ne sert à rien : la réponse remonte telle quelle
      // pour que la boucle s'arrête tout de suite. Sans ce corps (passerelle,
      // coupure), c'est une erreur réseau, tolérée quelques fois.
      const error = await captureErrorBody(response);
      if (error) return error;
      throw new DataleonApiException('Failed to send capture frame', response.status);
    }

    const text = await response.text();
    if (!text) return {};
    return JSON.parse(text);
  }

  async generateSignedUploadUrl(params) {
    const url = `${this.config.baseUrl}/generate-signed-url`;
    const response = await this._fetch(url, {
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

  /** Télécharge une ressource (police du client…) et renvoie ses octets. */
  async downloadBytes(url) {
    const response = await this._fetch(url, { method: 'GET' }, 60_000);
    if (response.status < 200 || response.status >= 300) {
      throw new DataleonApiException('Failed to download bytes', response.status);
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  async uploadBytesToSignedUrl(params) {
    const { signedUrl, fileUri, contentType } = params;

    // PUT des octets bruts vers S3 (pas de FormData). Comme Flutter (qui PUT ses
    // octets en mémoire), on envoie le FICHIER nativement via expo-file-system
    // `uploadAsync` (fiable sur Android/iOS). On évite fetch(file://)/blob et
    // les data: URI (protocole `data` non supporté par le fetch natif RN).
    // L'API legacy (uploadAsync) a été déplacée dans "expo-file-system/legacy"
    // (le module principal la déprécie et lève une erreur). On tente le legacy
    // d'abord, puis le module principal (anciennes versions).
    let FileSystem = null;
    try { FileSystem = require('expo-file-system/legacy'); } catch {}
    if (typeof FileSystem?.uploadAsync !== 'function') {
      try { FileSystem = require('expo-file-system'); } catch {}
    }

    if (fileUri && typeof FileSystem?.uploadAsync === 'function') {
      const BINARY = FileSystem.FileSystemUploadType?.BINARY_CONTENT ?? 0;
      const result = await FileSystem.uploadAsync(signedUrl, fileUri, {
        httpMethod: 'PUT',
        headers: { 'Content-Type': contentType },
        uploadType: BINARY,
      });
      if (result.status < 200 || result.status >= 300) {
        throw new DataleonApiException('Failed to upload file to signed url', result.status);
      }
    } else {
      // Repli (bare RN sans expo-file-system) : lecture du fichier en blob.
      const fileResp = await this._fetch(fileUri, {}, 60_000);
      const blob = await fileResp.blob();
      const response = await this._fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      }, 120_000);
      if (response.status < 200 || response.status >= 300) {
        throw new DataleonApiException('Failed to upload file to signed url', response.status);
      }
    }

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
    const response = await this._fetch(url, {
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
    const response = await this._fetch(url, {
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
    const rawType = params.contentType ?? 'image/jpeg';
    const contentType = ALLOWED_UPLOAD_TYPES.has(rawType) ? rawType : 'image/jpeg';

    const formData = new FormData();
    formData.append('step', params.stepName);
    formData.append(params.fieldName, {
      uri: params.fileUri,
      name: params.fileName,
      type: contentType,
    });

    const response = await this._fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.sessionToken}`,
        ...this._accountTenantHeader,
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
    const response = await this._fetch(url, {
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
