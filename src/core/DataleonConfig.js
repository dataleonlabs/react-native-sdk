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
