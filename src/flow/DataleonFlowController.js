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
    this._activeChainedDocument = undefined;
    this._selectedChainedDocumentOption = undefined;
    this._pendingChainedDocuments = [];
    this._completedDocumentKeys = [];
    this._uploadedFiles = new Map();
    this._uploadedFilesByDocument = new Map();
    this._configErrorMessage = undefined;
    this._contentsConfig = {};
    this._chainedDocIntroShown = false;
    this._hasCompletedChainedCustomDocuments = false;
    this._customFontFamily = null;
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
  get activeChainedDocument() { return this._activeChainedDocument; }
  get selectedChainedDocumentOption() { return this._selectedChainedDocumentOption; }
  get pendingChainedDocuments() { return [...this._pendingChainedDocuments]; }
  get completedDocumentKeys() { return [...this._completedDocumentKeys]; }
  get hasCompletedChainedCustomDocuments() { return this._hasCompletedChainedCustomDocuments; }
  get contentsConfig() { return this._contentsConfig; }
  get customFontFamily() { return this._customFontFamily; }

  get dashboardConfiguration() {
    return this._workspace?.dashboardConfiguration ?? {};
  }

  get webviewConfig() {
    const preferredKey = this._languageCode.toLowerCase().startsWith('en')
      ? 'webviewConfigEN'
      : 'webviewConfig';
    const raw = this.dashboardConfiguration[preferredKey] ??
      this.dashboardConfiguration.webviewConfig;

    let base = {};
    if (raw && typeof raw === 'string' && raw.trim().length > 0) {
      try {
        base = JSON.parse(raw);
      } catch {
        try {
          base = this._parseSimpleYaml(raw);
        } catch {
          base = {};
        }
      }
    }

    if (!this._contentsConfig || Object.keys(this._contentsConfig).length === 0) {
      return base;
    }
    return { ...base, ...this._contentsConfig };
  }

  get advancedDesignConfiguration() {
    const raw = this.dashboardConfiguration.advancedDesignConfiguration;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    if (typeof raw === 'string' && raw.length > 0) {
      try {
        const decoded = JSON.parse(raw);
        if (decoded && typeof decoded === 'object') return decoded;
      } catch {}
    }
    return {};
  }

  get formSteps() {
    const form = this.webviewConfig.form;
    if (!Array.isArray(form)) return [];
    return form.filter((s) => s && typeof s === 'object');
  }

  get uploadedFiles() {
    return this._uploadedFiles;
  }

  get uploadedFilesByDocument() {
    return this._uploadedFilesByDocument;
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
    this._activeChainedDocument = undefined;
    this._selectedChainedDocumentOption = undefined;
    this._notify();
  }

  selectChainedDocumentOption(option) {
    this._selectedChainedDocumentOption = option ? { ...option } : undefined;

    const internalName = this._selectedChainedDocumentOption?.internalName;
    if (typeof internalName === 'string' && internalName.length > 0) {
      this._documentType = internalName;
    } else {
      const activeKey = this._activeChainedDocument?.key;
      if (typeof activeKey === 'string' && activeKey.length > 0) {
        this._documentType = activeKey;
      }
    }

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

    const documentKey = this.currentDocumentKey;
    if (documentKey) {
      const files = this._uploadedFilesByDocument.get(documentKey) ?? new Map();
      files.set(params.phase, {
        url: params.url,
        name: params.name,
        key: params.key,
      });
      this._uploadedFilesByDocument.set(documentKey, files);
    }

    this._notify();
  }

  clearUploadedFiles() {
    this._uploadedFiles.clear();
    this._uploadedFilesByDocument.clear();
    this._notify();
  }

  get customDocuments() {
    const customDocuments = this.dashboardConfiguration.kycCustomDocuments;
    if (!Array.isArray(customDocuments)) return [];
    return customDocuments.filter((document) => document && typeof document === 'object');
  }

  get visibleCustomDocuments() {
    return this.customDocuments.filter((document) => !this.isChainedCustomDocument(document));
  }

  get currentDocumentKey() {
    const customKey = this._selectedCustomDocument?.key;
    if (typeof customKey === 'string' && customKey.length > 0) {
      return customKey;
    }

    if (typeof this._documentType === 'string' && this._documentType.length > 0) {
      return this._documentType;
    }

    return undefined;
  }

  isChainedCustomDocument(document) {
    if (!document || typeof document !== 'object') return false;
    const previousDocumentKey = document.previousDocumentKey;
    return document.enableDocumentChain === true &&
      typeof previousDocumentKey === 'string' &&
      previousDocumentKey.length > 0;
  }

  hasWorldCountryForCustomDocument(document) {
    const countries = document?.countries;
    if (!Array.isArray(countries)) return false;

    return countries.some(
      (country) => country && typeof country === 'object' && country.key === 'world',
    );
  }

  hasSelectableCountryForCustomDocument(document) {
    const countries = document?.countries;
    if (!Array.isArray(countries)) return false;

    for (const group of countries) {
      if (!group || typeof group !== 'object') continue;

      const groupValue = typeof group.value === 'string' ? group.value.trim().toLowerCase() : '';
      if (groupValue && groupValue !== 'world') {
        return true;
      }

      const nestedCountries = group.countries;
      if (!Array.isArray(nestedCountries)) continue;

      for (const country of nestedCountries) {
        if (!country || typeof country !== 'object') continue;
        const countryValue = typeof country.value === 'string'
          ? country.value.trim().toLowerCase()
          : '';
        if (countryValue && countryValue !== 'world') {
          return true;
        }
      }
    }

    return false;
  }

  shouldSkipCountryStepForCustomDocument(document) {
    return this.hasWorldCountryForCustomDocument(document) &&
      !this.hasSelectableCountryForCustomDocument(document);
  }

  getFlowStepTrigger(previousDocumentKey) {
    if (!previousDocumentKey) return null;
    const prefix = '__step__:';
    if (previousDocumentKey.startsWith(prefix)) {
      const rest = previousDocumentKey.substring(prefix.length);
      const n = parseInt(rest, 10);
      return isNaN(n) ? null : n;
    }
    return null;
  }

  matchesPreviousDocumentKey(previousDocumentKey, completedDocKey, completedFlowStep) {
    if (!previousDocumentKey) return false;

    const stepTrigger = this.getFlowStepTrigger(previousDocumentKey);
    if (stepTrigger !== null) {
      return completedFlowStep != null && completedFlowStep === stepTrigger;
    }

    if (previousDocumentKey === completedDocKey) return true;

    if (previousDocumentKey === 'id') {
      const identitySet = new Set(['id_card', 'passport', 'identity']);
      return identitySet.has(completedDocKey);
    }

    return false;
  }

  matchesPreviousStepTriggerOptionValues(previousStepTriggerOptionValues, completedDocKey, completedSelectedOptionId) {
    if (!Array.isArray(previousStepTriggerOptionValues) || previousStepTriggerOptionValues.length === 0) {
      return true;
    }
    const selectedId = completedSelectedOptionId ?? '';
    const trigger = `${completedDocKey}::${selectedId}`;
    return previousStepTriggerOptionValues.some((item) => typeof item === 'string' && item === trigger);
  }

  getNextChainedDocuments(completedDocumentKey, { excludedKeys = [], completedFlowStep, completedSelectedOptionId } = {}) {
    if (!completedDocumentKey || completedDocumentKey.length === 0) return [];

    return this.customDocuments.filter((document) => {
      if (!this.isChainedCustomDocument(document)) return false;

      const prevKey = document.previousDocumentKey;
      if (typeof prevKey !== 'string' || prevKey.length === 0) return false;

      if (!this.matchesPreviousDocumentKey(prevKey, completedDocumentKey, completedFlowStep)) {
        const prevOptions = Array.isArray(document.previousStepTriggerOptionValues)
          ? document.previousStepTriggerOptionValues
          : null;
        if (!this.matchesPreviousStepTriggerOptionValues(prevOptions, completedDocumentKey, completedSelectedOptionId)) {
          return false;
        }
      }

      const key = document.key;
      if (typeof key !== 'string' || key.length === 0) return false;

      return !this._completedDocumentKeys.includes(key) && !excludedKeys.includes(key);
    });
  }

  hasChainedDocIntroContent() {
    const content = this.webviewConfig['intro_custom_document'];
    return typeof content === 'string' && content.trim().length > 0;
  }

  chainedDocumentIntroComplete() {
    this._chainedDocIntroShown = true;
    this.goToStep(DataleonFlowStep.chainedCustomDocument);
    this._notify();
  }

  beginChainedDocument(document) {
    const normalizedDocument = { ...document };
    this._activeChainedDocument = normalizedDocument;
    this._selectedCustomDocument = normalizedDocument;
    this._selectedChainedDocumentOption = undefined;
    this._documentType = normalizedDocument.key;

    if (!this._documentCountry && this.shouldSkipCountryStepForCustomDocument(normalizedDocument)) {
      this._documentCountry = '';
    }

    if (!this._chainedDocIntroShown && this.hasChainedDocIntroContent()) {
      this.goToStep(DataleonFlowStep.chainedDocumentIntro);
    } else {
      this.goToStep(DataleonFlowStep.chainedCustomDocument);
    }
    this._notify();
  }

  startActiveChainedDocumentCapture() {
    const activeDocument = this._activeChainedDocument;
    if (!activeDocument) {
      this.goToStep(DataleonFlowStep.success);
      this._notify();
      return;
    }

    if (this._documentCountry != null && this._documentCountry !== '') {
      this.goToStep(DataleonFlowStep.document);
      this._notify();
      return;
    }

    if (this.shouldSkipCountryStepForCustomDocument(activeDocument)) {
      this._documentCountry = '';
      this.goToStep(DataleonFlowStep.document);
      this._notify();
      return;
    }

    this._documentCountry = undefined;
    this.goToStep(DataleonFlowStep.documentCountry);
    this._notify();
  }

  completeCurrentDocumentAndContinue({ completedSelectedOptionId, completedFlowStep } = {}) {
    if (this._activeChainedDocument) {
      this._hasCompletedChainedCustomDocuments = true;
    }

    const completedKey = this.currentDocumentKey;
    if (!completedKey) return false;

    if (completedSelectedOptionId != null) {
      this._completedDocumentSelectedOptions = this._completedDocumentSelectedOptions ?? {};
      this._completedDocumentSelectedOptions[completedKey] = completedSelectedOptionId;
    }

    if (!this._completedDocumentKeys.includes(completedKey)) {
      this._completedDocumentKeys.push(completedKey);
    }

    const remainingQueue = this._activeChainedDocument && this._pendingChainedDocuments.length > 0
      ? this._pendingChainedDocuments.slice(1)
      : [];

    const excludedKeys = new Set([
      ...this._completedDocumentKeys,
      ...remainingQueue.map((document) => document.key).filter((key) => typeof key === 'string'),
    ]);

    const effectiveFlowStep = completedFlowStep ?? this._completedDocumentKeys.length;

    const discoveredQueue = this.getNextChainedDocuments(completedKey, {
      excludedKeys: [...excludedKeys],
      completedFlowStep: effectiveFlowStep,
      completedSelectedOptionId: completedSelectedOptionId ?? this._completedDocumentSelectedOptions?.[completedKey],
    });

    for (const document of discoveredQueue) {
      const key = document.key;
      if (typeof key !== 'string') continue;
      const alreadyQueued = remainingQueue.some((item) => item.key === key);
      if (!alreadyQueued) {
        remainingQueue.push(document);
      }
    }

    if (remainingQueue.length > 0) {
      this._pendingChainedDocuments = [...remainingQueue];
      this.beginChainedDocument(this._pendingChainedDocuments[0]);
      return true;
    }

    this._pendingChainedDocuments = [];
    this._activeChainedDocument = undefined;
    this._selectedChainedDocumentOption = undefined;
    return false;
  }

  getDocumentDisplayName(key, lang) {
    if (!key) return key ?? '';
    const validators = this._requestConfig?.properties_validators;
    if (Array.isArray(validators)) {
      const meta = validators.find((v) => v && v.key === key);
      if (meta) {
        if (typeof meta.name === 'string' && meta.name.trim().length > 0) return meta.name.trim();
        if (lang?.startsWith('fr') && typeof meta.displayNameFR === 'string' && meta.displayNameFR.trim().length > 0) return meta.displayNameFR.trim();
        if (typeof meta.displayNameEN === 'string' && meta.displayNameEN.trim().length > 0) return meta.displayNameEN.trim();
        if (typeof meta.displayNameFR === 'string' && meta.displayNameFR.trim().length > 0) return meta.displayNameFR.trim();
      }
    }
    return key;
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

  async _loadCustomFonts() {
    const adConfig = this.advancedDesignConfiguration;
    const enabled = adConfig.customFontEnabled;
    if (enabled !== true && enabled !== 'true' && enabled !== 1) return;

    const normalKey = adConfig.fontNormalKey;
    if (!normalKey || typeof normalKey !== 'string' || !normalKey.trim()) return;

    let Font = null;
    try { Font = require('expo-font'); } catch {}
    if (!Font?.loadAsync) return;

    const ASSETS_BASE = 'https://customer-assets.eu-west-1.dataleon.ai';
    const fontUrl = normalKey.trim().startsWith('http')
      ? normalKey.trim()
      : `${ASSETS_BASE}/${normalKey.trim()}`;

    if (!fontUrl.startsWith(ASSETS_BASE)) return;

    try {
      await Font.loadAsync({ DataleonCustom: { uri: fontUrl } });
      this._customFontFamily = 'DataleonCustom';
    } catch {}
  }

  async fetchConfig() {
    this._loading = true;
    this._progress = 0;
    if (this._config.initialLanguage) {
      this._languageCode = this._config.initialLanguage;
    }
    this._notify();

    try {
      this.updateProgress(5);
      const config = await this._apiService.fetchRequestConfig();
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
        const iso3ToIso2 = {
          fra: 'fr', eng: 'en', ara: 'ar', deu: 'de',
          ita: 'it', por: 'pt', spa: 'es', nld: 'nl',
        };
        const normalized = language.toLowerCase();
        this._languageCode = iso3ToIso2[normalized] ?? language;
      }

      try {
        const contentsData = await this._apiService.fetchContentsConfig();
        const langContent = contentsData[this._languageCode] ??
          contentsData[this._languageCode.split('-')[0]] ??
          contentsData['fr'];
        if (langContent && typeof langContent === 'object') {
          this._contentsConfig = langContent;
        }
      } catch {}

      this.updateProgress(100);

      await this._loadCustomFonts();

      await new Promise((resolve) => setTimeout(resolve, 2600));

      this._loading = false;
      this.goToStep(DataleonFlowStep.welcome);
    } catch (e) {
      this._configErrorMessage = e?.message ?? 'An error occurred';
      this._loading = false;
      if (e instanceof DataleonApiException && e.statusCode === 403) {
        this.goToStep(DataleonFlowStep.alreadyProcessed);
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

  handleCaptureClose() {
    if (this._activeChainedDocument) {
      this.goToStep(DataleonFlowStep.chainedCustomDocument);
      return;
    }

    if (
      this._documentType === 'passport' &&
      this._documentCountry === '' &&
      this.hasWorldCountryForDocType(this._documentType)
    ) {
      this.goToStep(DataleonFlowStep.documentType);
      return;
    }

    this.previousStep();
  }

  exitChainedDocumentFlow() {
    this._activeChainedDocument = undefined;
    this._pendingChainedDocuments = [];
    this._selectedChainedDocumentOption = undefined;
    this._selectedCustomDocument = undefined;
    this._documentType = undefined;
    this._documentCountry = undefined;
    this.goToStep(DataleonFlowStep.documentType);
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

  /**
   * La capture temps réel s'est arrêtée sans succès : onResult reçoit
   * DataleonStatus.error avec `code` (capture_timeout, capture_max_attempts…).
   * Le parcours reste ouvert : l'utilisateur peut réessayer.
   */
  reportCaptureError(code) {
    this.setError(code);
  }

  /** Capture relancée après une erreur : le parcours repart (`started`). */
  resumeAfterCaptureError() {
    if (this._result.status !== DataleonStatus.error) return;
    this._result = { status: DataleonStatus.started };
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
    this._activeChainedDocument = undefined;
    this._selectedChainedDocumentOption = undefined;
    this._pendingChainedDocuments = [];
    this._completedDocumentKeys = [];
    this._completedDocumentSelectedOptions = {};
    this._uploadedFiles.clear();
    this._uploadedFilesByDocument.clear();
    this._chainedDocIntroShown = false;
    this._hasCompletedChainedCustomDocuments = false;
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
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      i++;

      if (!trimmed || trimmed.startsWith('#')) continue;

      const colonIndex = trimmed.indexOf(':');
      if (colonIndex === -1) continue;

      const key = trimmed.substring(0, colonIndex).trim();
      const valueRaw = trimmed.substring(colonIndex + 1).trim();

      const isLiteralBlock = valueRaw === '|' || valueRaw === '|-';
      const isFoldedBlock = valueRaw === '>' || valueRaw === '>-';

      if (isLiteralBlock || isFoldedBlock) {
        const stripTrailing = valueRaw.endsWith('-');
        const blockLines = [];
        let baseIndent = -1;

        while (i < lines.length) {
          const nextLine = lines[i];
          if (nextLine.trim().length === 0) {
            blockLines.push('');
            i++;
            continue;
          }
          const indent = nextLine.length - nextLine.trimStart().length;
          if (baseIndent === -1) baseIndent = indent;
          if (indent < baseIndent) break;
          blockLines.push(nextLine.substring(baseIndent));
          i++;
        }

        if (stripTrailing) {
          while (blockLines.length > 0 && blockLines[blockLines.length - 1].trim() === '') {
            blockLines.pop();
          }
        }

        if (isFoldedBlock) {
          let folded = '';
          for (const bl of blockLines) {
            if (bl.trim() === '') {
              folded += '\n\n';
            } else {
              if (folded.length > 0 && !folded.endsWith('\n')) folded += ' ';
              folded += bl;
            }
          }
          result[key] = folded.replace(/\n{3,}/g, '\n\n').trim();
        } else {
          result[key] = blockLines.join('\n');
        }
        continue;
      }

      let value = valueRaw;
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      } else if (value === 'true') {
        value = true;
      } else if (value === 'false') {
        value = false;
      } else if (value !== '' && !isNaN(Number(value))) {
        value = Number(value);
      }
      result[key] = value;
    }

    return result;
  }
}
