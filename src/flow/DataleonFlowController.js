import { DataleonConfig } from '../core/DataleonConfig';
import { DataleonStatus } from '../core/DataleonStatus';
import { DataleonApiService, DataleonApiException } from '../services/DataleonApiService';
import { DataleonFlowStep, DEFAULT_FLOW_STEPS } from './DataleonFlowStep';

export class DataleonFlowController {
  constructor(params) {
    this._config = params.config;
    this._apiService = params.apiService ?? new DataleonApiService(params.config);
    this._steps = params.steps ?? [...DEFAULT_FLOW_STEPS];
    this._currentIndex = 0;
    this._result = { status: DataleonStatus.idle };
    this._stepResults = new Map();
    this._loading = false;
    this._progress = 0;
    this._requestConfig = undefined;
    this._workspace = undefined;
    this._languageCode = 'fr';
    this._documentType = undefined;
    this._documentCountry = undefined;
    this._selectedCustomDocument = undefined;
    this._uploadedFiles = new Map();
    this._configErrorMessage = undefined;
    this._listeners = new Set();
  }

  // --- Getters ---

  get config() { return this._config; }
  get configErrorMessage() { return this._configErrorMessage; }
  get apiService() { return this._apiService; }
  get steps() { return this._steps; }
  get currentIndex() { return this._currentIndex; }
  get currentStep() { return this._steps[this._currentIndex]; }
  get result() { return this._result; }
  get isLastStep() { return this._currentIndex >= this._steps.length - 1; }
  get isLoading() { return this._loading; }
  get progress() { return this._progress; }
  get requestConfig() { return this._requestConfig; }

  get requestResult() {
    return this._requestConfig?.result ?? {};
  }

  get workspace() { return this._workspace; }
  get languageCode() { return this._languageCode; }
  get documentType() { return this._documentType; }
  get documentCountry() { return this._documentCountry; }
  get selectedCustomDocument() { return this._selectedCustomDocument; }

  get dashboardConfiguration() {
    return this._workspace?.dashboardConfiguration ?? {};
  }

  get webviewConfig() {
    const preferredKey = this._languageCode.toLowerCase().startsWith('en')
      ? 'webviewConfigEN'
      : 'webviewConfig';
    const raw = this.dashboardConfiguration[preferredKey] ??
      this.dashboardConfiguration.webviewConfig;
    if (!raw || typeof raw !== 'string' || raw.trim().length === 0) return {};

    try {
      return JSON.parse(raw);
    } catch {
      try {
        return this._parseSimpleYaml(raw);
      } catch {
        return {};
      }
    }
  }

  get formSteps() {
    const form = this.webviewConfig.form;
    if (!Array.isArray(form)) return [];
    return form.filter((s) => s && typeof s === 'object');
  }

  get uploadedFiles() {
    return this._uploadedFiles;
  }

  get stepResults() {
    return this._stepResults;
  }

  // --- Listeners ---

  addListener(fn) {
    this._listeners.add(fn);
  }

  removeListener(fn) {
    this._listeners.delete(fn);
  }

  _notify() {
    this._listeners.forEach((fn) => fn());
  }

  // --- Setters ---

  setLoading(value) {
    this._loading = value;
    this._notify();
  }

  updateProgress(value) {
    this._progress = Math.max(0, Math.min(100, value));
    this._notify();
  }

  setLanguage(languageCode) {
    this._languageCode = languageCode;
    this._notify();
  }

  selectDocumentType(documentType, customDocument) {
    this._documentType = documentType;
    this._selectedCustomDocument = customDocument;
    this._notify();
  }

  selectDocumentCountry(documentCountry) {
    this._documentCountry = documentCountry;
    this._notify();
  }

  saveUploadedFile(params) {
    this._uploadedFiles.set(params.phase, {
      url: params.url,
      name: params.name,
      key: params.key,
    });
    this._notify();
  }

  clearUploadedFiles() {
    this._uploadedFiles.clear();
    this._notify();
  }

  formStepForAction(action) {
    return this.formSteps.find((step) => step.page_action === action);
  }

  hasWorldCountryForDocType(docType) {
    if (!docType || docType.length === 0) return false;

    const customCountries = this._selectedCustomDocument?.countries;
    const kycCountries = this.dashboardConfiguration.kycCountries;
    const countriesByType = customCountries ??
      (kycCountries && typeof kycCountries === 'object' ? kycCountries[docType] : undefined);

    if (!Array.isArray(countriesByType)) return false;

    return countriesByType.some(
      (country) => country && typeof country === 'object' && country.key === 'world',
    );
  }

  // --- Config fetch ---

  async fetchConfig() {
    this._loading = true;
    this._progress = 0;
    this._notify();

    try {
      this.updateProgress(5);

      // Fetch token — retry up to 3 times
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await this._apiService.fetchToken();
          break;
        } catch (tokenErr) {
          if (attempt < 2) {
            this.updateProgress(5 + (attempt + 1) * 2);
            continue;
          }
          throw tokenErr;
        }
      }

      // Only proceed once token is stored
      if (!this._apiService.config.sessionToken) {
        throw new Error('Token not available');
      }

      this.updateProgress(12);

      // Fetch config — if 401, re-fetch token and retry once
      let config;
      try {
        config = await this._apiService.fetchRequestConfig();
      } catch (configErr) {
        if (
          configErr instanceof DataleonApiException &&
          configErr.statusCode === 401
        ) {
          // Token may not be propagated yet — re-fetch and retry
          await this._apiService.fetchToken();
          this.updateProgress(15);
          config = await this._apiService.fetchRequestConfig();
        } else {
          throw configErr;
        }
      }
      this.updateProgress(72);
      this._requestConfig = config;

      if (config.error === true) {
        this._configErrorMessage = config.message;
        this._loading = false;
        this.goToStep(DataleonFlowStep.alreadyProcessed);
        return;
      }

      const workspaceString = config.result?.metadata?.workspace;
      if (workspaceString && workspaceString.length > 0) {
        this._workspace = JSON.parse(workspaceString);
      }

      const language = config.result?.metadata?.language ??
        this.dashboardConfiguration.languageApp;
      if (language && language.length > 0) {
        this._languageCode = language;
      }

      this.updateProgress(100);

      this._loading = false;
      this.goToStep(DataleonFlowStep.welcome);
    } catch (e) {
      this._configErrorMessage = e?.message ?? e?.toString();
      this._loading = false;
      if (e instanceof DataleonApiException && e.statusCode === 403) {
        if (e.message === 'Request already processed') {
          this.goToStep(DataleonFlowStep.alreadyProcessed);
        } else {
          this.goToStep(DataleonFlowStep.error);
        }
      } else {
        this.goToStep(DataleonFlowStep.error);
      }
    }
  }

  // --- Navigation ---

  start() {
    this._result = { status: DataleonStatus.started };
    this._notify();
  }

  nextStep() {
    if (this._currentIndex >= this._steps.length - 1) {
      this.finish();
      return;
    }
    this._currentIndex += 1;
    this._notify();
  }

  previousStep() {
    if (this._currentIndex === 0) return;
    this._currentIndex -= 1;
    this._notify();
  }

  goToStep(step) {
    const index = this._steps.indexOf(step);
    if (index === -1) return;
    this._currentIndex = index;
    this._notify();
  }

  finish() {
    this._result = { status: DataleonStatus.finished };
    this._notify();
  }

  cancel() {
    this._result = { status: DataleonStatus.canceled };
    this._notify();
  }

  fail(error) {
    this._result = { status: DataleonStatus.failed, error };
    this._notify();
  }

  setError(error) {
    this._result = { status: DataleonStatus.error, error };
    this._notify();
  }

  abort() {
    this._result = { status: DataleonStatus.aborted };
    this._notify();
  }

  saveStepResult(step, result) {
    this._stepResults.set(step, result);
    this._notify();
  }

  // --- API actions ---

  async submitStepData(params) {
    this._loading = true;
    this._notify();
    try {
      const response = await this._apiService.submitStep(params);
      this._loading = false;
      this._notify();
      return response;
    } catch (e) {
      this._loading = false;
      this._notify();
      throw e;
    }
  }

  async uploadFile(params) {
    this._loading = true;
    this._notify();
    try {
      const response = await this._apiService.uploadFile(params);
      this._loading = false;
      this._notify();
      return response;
    } catch (e) {
      this._loading = false;
      this._notify();
      throw e;
    }
  }

  async completeSession() {
    this._loading = true;
    this._notify();
    try {
      await this._apiService.completeSession();
      this._loading = false;
      this.finish();
    } catch (e) {
      this._loading = false;
      this.fail(e?.toString());
    }
  }

  reset() {
    this._currentIndex = 0;
    this._result = { status: DataleonStatus.idle };
    this._stepResults.clear();
    this._loading = false;
    this._documentType = undefined;
    this._documentCountry = undefined;
    this._selectedCustomDocument = undefined;
    this._uploadedFiles.clear();
    this._notify();
  }

  dispose() {
    this._apiService.dispose();
    this._listeners.clear();
  }

  // --- Helpers ---

  _parseSimpleYaml(raw) {
    const result = {};
    const lines = raw.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const colonIndex = trimmed.indexOf(':');
      if (colonIndex === -1) continue;
      const key = trimmed.substring(0, colonIndex).trim();
      let value = trimmed.substring(colonIndex + 1).trim();
      if (value === 'true') value = true;
      else if (value === 'false') value = false;
      else if (!isNaN(Number(value)) && value !== '') value = Number(value);
      result[key] = value;
    }
    return result;
  }
}
