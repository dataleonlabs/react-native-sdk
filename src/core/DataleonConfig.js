export class DataleonConfig {
  constructor(params) {
    this.sessionId = params.sessionId;
    this.apiKey = params.apiKey;
    this.apiBaseUrl = params.apiBaseUrl;
    this.uploadBucket = params.uploadBucket;
    this.appVersion = params.appVersion ?? '1.0.1';
    this._sessionToken = undefined;
  }

  get sessionToken() {
    return this._sessionToken ?? this.sessionId;
  }

  set sessionToken(token) {
    this._sessionToken = token;
  }

  get baseUrl() {
    if (this.apiBaseUrl && this.apiBaseUrl.length > 0) {
      return this.apiBaseUrl;
    }
    return 'https://inference.eu-west-1.dataleon.ai';
  }
}
