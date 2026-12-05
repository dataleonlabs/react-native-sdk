export class DataleonConfig {
  constructor(params) {
    this.sessionId = params.sessionId;
    this.token = params.token;
    this.accountTenant = params.accountTenant;
    if (params.apiBaseUrl && !params.apiBaseUrl.startsWith('https://')) {
      throw new Error('[Dataleon] apiBaseUrl must use HTTPS');
    }
    this.apiBaseUrl = params.apiBaseUrl;
    this.uploadBucket = params.uploadBucket;
    this.appVersion = params.appVersion ?? '2.0.0';
    this.initialLanguage = params.initialLanguage;
    this.pinnedCertificates = Array.isArray(params.pinnedCertificates) ? params.pinnedCertificates : null;

    // Capture temps réel (recto, verso, selfie) : délai minimal entre deux
    // images envoyées, nombre maximal d'images et durée maximale d'une étape.
    // Au-delà, la capture s'arrête et onResult reçoit DataleonStatus.error
    // (`capture_max_attempts`, `capture_timeout`). Le serveur ferme de toute
    // façon une étape après 300 images ou 6 minutes.
    this.captureFrameIntervalMs = params.captureFrameIntervalMs ?? 400;
    this.captureMaxAttempts = params.captureMaxAttempts ?? 300;
    // Durée de CHAQUE étape caméra (recto, verso, selfie) : 2 minutes par défaut,
    // décomptées dès que la caméra est prête et remises à zéro à chaque étape,
    // « Réessayer » et « Reprendre ». Écoulée : plus aucun envoi, code capture_timeout.
    this.captureTimeoutMs = params.captureTimeoutMs ?? 2 * 60 * 1000;
    if (!Number.isFinite(this.captureFrameIntervalMs) || this.captureFrameIntervalMs < 0) {
      throw new Error('[Dataleon] captureFrameIntervalMs must be a non-negative number');
    }
    if (!Number.isInteger(this.captureMaxAttempts) || this.captureMaxAttempts < 1) {
      throw new Error('[Dataleon] captureMaxAttempts must be an integer >= 1');
    }
    if (!Number.isFinite(this.captureTimeoutMs) || this.captureTimeoutMs <= 0) {
      throw new Error('[Dataleon] captureTimeoutMs must be a positive number');
    }
  }

  get sessionToken() {
    return this.token;
  }

  set sessionToken(token) {
    this.token = token;
  }

  get accountTenantHeader() {
    if (typeof this.accountTenant === 'string' && this.accountTenant.trim().length > 0) {
      return this.accountTenant.trim();
    }
    return null;
  }

  get baseUrl() {
    if (this.apiBaseUrl && this.apiBaseUrl.length > 0) {
      return this.apiBaseUrl;
    }
    return 'https://inference.eu-west-1.dataleon.ai';
  }
}
