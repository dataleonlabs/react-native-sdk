export class DataleonConfig {
  constructor(params) {
    this.sessionId = params.sessionId;
    this.token = params.token;
    this.accountTenant = params.accountTenant;
    if (params.apiBaseUrl) {
      const isHttps = params.apiBaseUrl.startsWith('https://');
      // http n'est toléré que pour un backend local (développement).
      const isLocalhostHttp = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(
        params.apiBaseUrl
      );
      if (!isHttps && !isLocalhostHttp) {
        throw new Error('[Dataleon] apiBaseUrl must use HTTPS (http is only allowed for localhost)');
      }
    }
    this.apiBaseUrl = params.apiBaseUrl;
    this.uploadBucket = params.uploadBucket;
    this.appVersion = params.appVersion ?? '2.0.1';
    this.initialLanguage = params.initialLanguage;
    // Bucket des ressources du client (polices personnalisées…), lu via une URL
    // signée GET.
    this.customerAssetsBucket = params.customerAssetsBucket ?? 'yap-assets-customer';
    this.pinnedCertificates = Array.isArray(params.pinnedCertificates) ? params.pinnedCertificates : null;

    // Capture temps réel (recto, verso, selfie) : délai minimal entre deux
    // images envoyées (0 par défaut : l'image suivante part dès la réponse,
    // comme la webview), nombre maximal d'images et durée maximale d'une
    // étape. Délai écoulé : message + caméra relancée ; nombre d'images
    // atteint : feuille d'erreur + « Réessayer ». Le serveur ferme de toute
    // façon une étape après 300 images ou 6 minutes.
    this.captureFrameIntervalMs = params.captureFrameIntervalMs ?? 0;
    this.captureMaxAttempts = params.captureMaxAttempts ?? 300;
    // Durée de CHAQUE étape caméra (recto, verso, selfie) : 3 minutes par défaut,
    // décomptées dès que la caméra est prête et remises à zéro à chaque étape,
    // « Réessayer » et « Reprendre ». Écoulée : plus aucun envoi, code capture_timeout.
    this.captureTimeoutMs = params.captureTimeoutMs ?? 3 * 60 * 1000;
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
