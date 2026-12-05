import { DataleonFlowController } from '../../src/flow/DataleonFlowController';
import { DataleonConfig } from '../../src/core/DataleonConfig';
import { DataleonStatus } from '../../src/core/DataleonStatus';
import { DataleonFlowStep, DEFAULT_FLOW_STEPS } from '../../src/flow/DataleonFlowStep';

global.fetch = jest.fn();

function makeController(overrides = {}) {
  const config = new DataleonConfig({ sessionId: 's', token: 'tok' });
  const mockApiService = {
    fetchRequestConfig: jest.fn().mockResolvedValue({
      error: false,
      result: { metadata: { workspace: '{}', language: 'en' } },
    }),
    fetchContentsConfig: jest.fn().mockResolvedValue({}),
    submitStep: jest.fn().mockResolvedValue({ ok: true }),
    uploadFile: jest.fn().mockResolvedValue({ ok: true }),
    completeSession: jest.fn().mockResolvedValue(),
    dispose: jest.fn(),
    config,
  };
  return new DataleonFlowController({
    config,
    apiService: mockApiService,
    ...overrides,
  });
}

describe('DataleonFlowController', () => {
  describe('constructor', () => {
    it('initializes with idle status', () => {
      const ctrl = makeController();
      expect(ctrl.result.status).toBe(DataleonStatus.idle);
    });

    it('uses default flow steps', () => {
      const ctrl = makeController();
      expect(ctrl.steps).toEqual(DEFAULT_FLOW_STEPS);
    });

    it('starts at index 0', () => {
      const ctrl = makeController();
      expect(ctrl.currentIndex).toBe(0);
      expect(ctrl.currentStep).toBe('loading');
    });

    it('accepts custom steps', () => {
      const ctrl = makeController({ steps: ['welcome', 'success'] });
      expect(ctrl.steps).toEqual(['welcome', 'success']);
    });

    it('defaults language to fr', () => {
      const ctrl = makeController();
      expect(ctrl.languageCode).toBe('fr');
    });
  });

  describe('getters', () => {
    it('config returns the config', () => {
      const ctrl = makeController();
      expect(ctrl.config.sessionId).toBe('s');
    });

    it('isLastStep', () => {
      const ctrl = makeController({ steps: ['a', 'b'] });
      expect(ctrl.isLastStep).toBe(false);
      ctrl.nextStep(); // go to 'b'
      expect(ctrl.isLastStep).toBe(true);
    });

    it('isLoading defaults to false', () => {
      const ctrl = makeController();
      expect(ctrl.isLoading).toBe(false);
    });

    it('progress defaults to 0', () => {
      const ctrl = makeController();
      expect(ctrl.progress).toBe(0);
    });

    it('dashboardConfiguration defaults to empty object', () => {
      const ctrl = makeController();
      expect(ctrl.dashboardConfiguration).toEqual({});
    });

    it('requestResult defaults to empty object', () => {
      const ctrl = makeController();
      expect(ctrl.requestResult).toEqual({});
    });

    it('uploadedFiles is a Map', () => {
      const ctrl = makeController();
      expect(ctrl.uploadedFiles instanceof Map).toBe(true);
    });
  });

  describe('listeners', () => {
    it('notifies listeners on state change', () => {
      const ctrl = makeController();
      const listener = jest.fn();
      ctrl.addListener(listener);
      ctrl.start();
      expect(listener).toHaveBeenCalled();
    });

    it('can remove listeners', () => {
      const ctrl = makeController();
      const listener = jest.fn();
      ctrl.addListener(listener);
      ctrl.removeListener(listener);
      ctrl.start();
      expect(listener).not.toHaveBeenCalled();
    });

    it('supports multiple listeners', () => {
      const ctrl = makeController();
      const l1 = jest.fn();
      const l2 = jest.fn();
      ctrl.addListener(l1);
      ctrl.addListener(l2);
      ctrl.start();
      expect(l1).toHaveBeenCalled();
      expect(l2).toHaveBeenCalled();
    });
  });

  describe('navigation', () => {
    it('start sets status to started', () => {
      const ctrl = makeController();
      ctrl.start();
      expect(ctrl.result.status).toBe(DataleonStatus.started);
    });

    it('nextStep advances index', () => {
      const ctrl = makeController();
      ctrl.nextStep();
      expect(ctrl.currentIndex).toBe(1);
    });

    it('nextStep on last step calls finish', () => {
      const ctrl = makeController({ steps: ['a'] });
      ctrl.nextStep();
      expect(ctrl.result.status).toBe(DataleonStatus.finished);
    });

    it('previousStep decreases index', () => {
      const ctrl = makeController();
      ctrl.nextStep();
      ctrl.nextStep();
      expect(ctrl.currentIndex).toBe(2);
      ctrl.previousStep();
      expect(ctrl.currentIndex).toBe(1);
    });

    it('previousStep does nothing at index 0', () => {
      const ctrl = makeController();
      ctrl.previousStep();
      expect(ctrl.currentIndex).toBe(0);
    });

    it('goToStep navigates to named step', () => {
      const ctrl = makeController();
      ctrl.goToStep(DataleonFlowStep.welcome);
      expect(ctrl.currentStep).toBe('welcome');
    });

    it('goToStep ignores invalid step', () => {
      const ctrl = makeController();
      ctrl.goToStep('nonexistent');
      expect(ctrl.currentIndex).toBe(0);
    });
  });

  describe('status transitions', () => {
    it('finish sets status to finished', () => {
      const ctrl = makeController();
      ctrl.finish();
      expect(ctrl.result.status).toBe(DataleonStatus.finished);
    });

    it('cancel sets status to canceled', () => {
      const ctrl = makeController();
      ctrl.cancel();
      expect(ctrl.result.status).toBe(DataleonStatus.canceled);
    });

    it('fail sets status and error', () => {
      const ctrl = makeController();
      ctrl.fail('something went wrong');
      expect(ctrl.result.status).toBe(DataleonStatus.failed);
      expect(ctrl.result.error).toBe('something went wrong');
    });

    it('setError sets error status', () => {
      const ctrl = makeController();
      ctrl.setError('oops');
      expect(ctrl.result.status).toBe(DataleonStatus.error);
      expect(ctrl.result.error).toBe('oops');
    });

    it('abort sets status to aborted', () => {
      const ctrl = makeController();
      ctrl.abort();
      expect(ctrl.result.status).toBe(DataleonStatus.aborted);
    });

    it('reportCaptureError reports the capture error code', () => {
      const ctrl = makeController();
      ctrl.reportCaptureError('capture_timeout');
      expect(ctrl.result).toEqual({ status: DataleonStatus.error, error: 'capture_timeout' });
    });

    it('resumeAfterCaptureError puts the flow back to started', () => {
      const ctrl = makeController();
      ctrl.reportCaptureError('capture_max_attempts');
      ctrl.resumeAfterCaptureError();
      expect(ctrl.result.status).toBe(DataleonStatus.started);
    });

    it('resumeAfterCaptureError leaves other statuses untouched', () => {
      const ctrl = makeController();
      ctrl.finish();
      ctrl.resumeAfterCaptureError();
      expect(ctrl.result.status).toBe(DataleonStatus.finished);
    });
  });

  describe('setters', () => {
    it('setLoading updates loading state', () => {
      const ctrl = makeController();
      ctrl.setLoading(true);
      expect(ctrl.isLoading).toBe(true);
      ctrl.setLoading(false);
      expect(ctrl.isLoading).toBe(false);
    });

    it('updateProgress clamps between 0 and 100', () => {
      const ctrl = makeController();
      ctrl.updateProgress(50);
      expect(ctrl.progress).toBe(50);
      ctrl.updateProgress(-10);
      expect(ctrl.progress).toBe(0);
      ctrl.updateProgress(200);
      expect(ctrl.progress).toBe(100);
    });

    it('setLanguage updates language', () => {
      const ctrl = makeController();
      ctrl.setLanguage('en');
      expect(ctrl.languageCode).toBe('en');
    });

    it('selectDocumentType stores type and custom doc', () => {
      const ctrl = makeController();
      ctrl.selectDocumentType('passport', { key: 'p' });
      expect(ctrl.documentType).toBe('passport');
      expect(ctrl.selectedCustomDocument).toEqual({ key: 'p' });
    });

    it('selectDocumentCountry stores country', () => {
      const ctrl = makeController();
      ctrl.selectDocumentCountry('FR');
      expect(ctrl.documentCountry).toBe('FR');
    });
  });

  describe('uploaded files', () => {
    it('saveUploadedFile stores file info', () => {
      const ctrl = makeController();
      ctrl.saveUploadedFile({ phase: 'front', url: 'u', name: 'n', key: 'k' });
      expect(ctrl.uploadedFiles.get('front')).toEqual({ url: 'u', name: 'n', key: 'k' });
    });

    it('clearUploadedFiles empties the map', () => {
      const ctrl = makeController();
      ctrl.saveUploadedFile({ phase: 'front', url: 'u', name: 'n', key: 'k' });
      ctrl.clearUploadedFiles();
      expect(ctrl.uploadedFiles.size).toBe(0);
    });
  });

  describe('step results', () => {
    it('saveStepResult stores result', () => {
      const ctrl = makeController();
      ctrl.saveStepResult('document', { passed: true });
      expect(ctrl.stepResults.get('document')).toEqual({ passed: true });
    });
  });

  describe('reset', () => {
    it('resets all state', () => {
      const ctrl = makeController();
      ctrl.nextStep();
      ctrl.setLanguage('en');
      ctrl.selectDocumentType('id');
      ctrl.selectDocumentCountry('FR');
      ctrl.saveUploadedFile({ phase: 'front', url: 'u', name: 'n', key: 'k' });
      ctrl.saveStepResult('doc', {});
      ctrl.reset();

      expect(ctrl.currentIndex).toBe(0);
      expect(ctrl.result.status).toBe(DataleonStatus.idle);
      expect(ctrl.documentType).toBeUndefined();
      expect(ctrl.documentCountry).toBeUndefined();
      expect(ctrl.uploadedFiles.size).toBe(0);
      expect(ctrl.stepResults.size).toBe(0);
    });
  });

  describe('dispose', () => {
    it('disposes api service and clears listeners', () => {
      const ctrl = makeController();
      const listener = jest.fn();
      ctrl.addListener(listener);
      ctrl.dispose();
      // After dispose, listener should not be called
      ctrl.start(); // this calls _notify but listeners are cleared
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('fetchConfig', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('transitions to welcome on success', async () => {
      const ctrl = makeController();
      ctrl.start();
      const fetchPromise = ctrl.fetchConfig();
      await jest.runAllTimersAsync();
      await fetchPromise;
      expect(ctrl.currentStep).toBe('welcome');
      expect(ctrl.isLoading).toBe(false);
    });

    it('sets language from config', async () => {
      const ctrl = makeController();
      const fetchPromise = ctrl.fetchConfig();
      await jest.runAllTimersAsync();
      await fetchPromise;
      expect(ctrl.languageCode).toBe('en');
    });

    it('normalizes ISO3 language codes', async () => {
      const config = new DataleonConfig({ sessionId: 's', token: 'tok' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchRequestConfig: jest.fn().mockResolvedValue({
            error: false,
            result: { metadata: { workspace: '{}', language: 'fra' } },
          }),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          config,
          dispose: jest.fn(),
        },
      });
      const fetchPromise = ctrl.fetchConfig();
      await jest.runAllTimersAsync();
      await fetchPromise;
      expect(ctrl.languageCode).toBe('fr');
    });

    it('uses initialLanguage from config before fetch', async () => {
      const config = new DataleonConfig({ sessionId: 's', token: 'tok', initialLanguage: 'ar' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchRequestConfig: jest.fn().mockResolvedValue({
            error: false,
            result: { metadata: { workspace: '{}' } },
          }),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          config,
          dispose: jest.fn(),
        },
      });
      const fetchPromise = ctrl.fetchConfig();
      await jest.runAllTimersAsync();
      await fetchPromise;
      expect(ctrl.languageCode).toBe('ar');
    });

    it('fetches and stores contentsConfig', async () => {
      const config = new DataleonConfig({ sessionId: 's', token: 'tok' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchRequestConfig: jest.fn().mockResolvedValue({
            error: false,
            result: { metadata: { workspace: '{}', language: 'fr' } },
          }),
          fetchContentsConfig: jest.fn().mockResolvedValue({
            fr: { welcome_title: 'Bienvenue' },
          }),
          config,
          dispose: jest.fn(),
        },
      });
      const fetchPromise = ctrl.fetchConfig();
      await jest.runAllTimersAsync();
      await fetchPromise;
      expect(ctrl.contentsConfig).toEqual({ welcome_title: 'Bienvenue' });
    });

    it('transitions to error on fetch failure', async () => {
      const config = new DataleonConfig({ sessionId: 's', token: 'tok' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchRequestConfig: jest.fn().mockRejectedValue(new Error('network')),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          config,
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe('error');
    });

    it('transitions to alreadyProcessed when config.error is true', async () => {
      const config = new DataleonConfig({ sessionId: 's', token: 'tok' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchRequestConfig: jest.fn().mockResolvedValue({ error: true, message: 'done' }),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          config,
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe('alreadyProcessed');
    });
  });

  describe('API actions', () => {
    it('submitStepData delegates to apiService', async () => {
      const ctrl = makeController();
      const result = await ctrl.submitStepData({ stepName: 'doc', data: {} });
      expect(result.ok).toBe(true);
      expect(ctrl.apiService.submitStep).toHaveBeenCalled();
    });

    it('submitStepData sets loading state', async () => {
      const ctrl = makeController();
      const listener = jest.fn();
      ctrl.addListener(listener);
      await ctrl.submitStepData({ stepName: 'doc', data: {} });
      // Called at least twice: loading=true and loading=false
      expect(listener.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    it('submitStepData throws and resets loading on error', async () => {
      const ctrl = makeController();
      ctrl.apiService.submitStep.mockRejectedValueOnce(new Error('fail'));
      await expect(ctrl.submitStepData({ stepName: 'x', data: {} })).rejects.toThrow('fail');
      expect(ctrl.isLoading).toBe(false);
    });

    it('uploadFile delegates to apiService', async () => {
      const ctrl = makeController();
      const result = await ctrl.uploadFile({ stepName: 's', fieldName: 'f', fileUri: 'u', fileName: 'n' });
      expect(result.ok).toBe(true);
    });

    it('uploadFile throws and resets loading on error', async () => {
      const ctrl = makeController();
      ctrl.apiService.uploadFile.mockRejectedValueOnce(new Error('upload fail'));
      await expect(ctrl.uploadFile({})).rejects.toThrow('upload fail');
      expect(ctrl.isLoading).toBe(false);
    });

    it('completeSession finishes on success', async () => {
      const ctrl = makeController();
      await ctrl.completeSession();
      expect(ctrl.result.status).toBe(DataleonStatus.finished);
    });

    it('completeSession fails on error', async () => {
      const ctrl = makeController();
      ctrl.apiService.completeSession.mockRejectedValueOnce(new Error('fail'));
      await ctrl.completeSession();
      expect(ctrl.result.status).toBe(DataleonStatus.failed);
    });
  });

  describe('webviewConfig', () => {
    it('returns empty object when no workspace', () => {
      const ctrl = makeController();
      expect(ctrl.webviewConfig).toEqual({});
    });

    it('parses JSON webviewConfig', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: '{"form":[{"page_action":"doc"}]}',
        },
      };
      expect(ctrl.webviewConfig.form).toHaveLength(1);
    });

    it('falls back to simple YAML parsing', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: 'key1: value1\nkey2: true\nkey3: 42',
        },
      };
      const wc = ctrl.webviewConfig;
      expect(wc.key1).toBe('value1');
      expect(wc.key2).toBe(true);
      expect(wc.key3).toBe(42);
    });

    it('prefers webviewConfigEN for English', () => {
      const ctrl = makeController();
      ctrl._languageCode = 'en';
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: '{"lang":"fr"}',
          webviewConfigEN: '{"lang":"en"}',
        },
      };
      expect(ctrl.webviewConfig.lang).toBe('en');
    });
  });

  describe('formSteps', () => {
    it('returns empty array when no form', () => {
      const ctrl = makeController();
      expect(ctrl.formSteps).toEqual([]);
    });

    it('filters out non-object entries', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: JSON.stringify({ form: [{ page_action: 'a' }, null, 'bad', { page_action: 'b' }] }),
        },
      };
      expect(ctrl.formSteps).toHaveLength(2);
    });
  });

  describe('formStepForAction', () => {
    it('finds step by page_action', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: JSON.stringify({ form: [{ page_action: 'capture' }] }),
        },
      };
      expect(ctrl.formStepForAction('capture')).toEqual({ page_action: 'capture' });
    });

    it('returns undefined for unknown action', () => {
      const ctrl = makeController();
      expect(ctrl.formStepForAction('nope')).toBeUndefined();
    });
  });

  describe('hasWorldCountryForDocType', () => {
    it('returns false for empty docType', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForDocType('')).toBe(false);
    });

    it('returns false for null docType', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForDocType(null)).toBe(false);
    });

    it('returns true when world country exists in kycCountries', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          kycCountries: { id: [{ key: 'world' }, { key: 'FR' }] },
        },
      };
      expect(ctrl.hasWorldCountryForDocType('id')).toBe(true);
    });

    it('returns false when world country does not exist', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          kycCountries: { id: [{ key: 'FR' }, { key: 'DE' }] },
        },
      };
      expect(ctrl.hasWorldCountryForDocType('id')).toBe(false);
    });

    it('uses custom document countries when available', () => {
      const ctrl = makeController();
      ctrl._selectedCustomDocument = { countries: [{ key: 'world' }] };
      expect(ctrl.hasWorldCountryForDocType('custom')).toBe(true);
    });
  });

  describe('_parseSimpleYaml', () => {
    it('parses key-value pairs', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('name: test\ncount: 5\nactive: true\ndisabled: false');
      expect(result.name).toBe('test');
      expect(result.count).toBe(5);
      expect(result.active).toBe(true);
      expect(result.disabled).toBe(false);
    });

    it('skips comments and empty lines', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('# comment\n\nkey: val');
      expect(result.key).toBe('val');
      expect(Object.keys(result)).toHaveLength(1);
    });

    it('skips lines without colon', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('no colon here\nkey: val');
      expect(result.key).toBe('val');
    });

    it('parses double-quoted strings', () => {
      const ctrl = makeController();
      expect(ctrl._parseSimpleYaml('key: "hello world"').key).toBe('hello world');
    });

    it('parses single-quoted strings', () => {
      const ctrl = makeController();
      expect(ctrl._parseSimpleYaml("key: 'hello world'").key).toBe('hello world');
    });

    it('handles literal block scalar (|)', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('text: |\n  line one\n  line two\n');
      expect(result.text).toContain('line one');
      expect(result.text).toContain('line two');
    });

    it('handles strip literal block scalar (|-)', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('text: |-\n  content\n');
      expect(result.text.trim()).toBe('content');
    });

    it('handles folded block scalar (>)', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('text: >\n  folded line one\n  folded line two\n');
      expect(result.text).toBeDefined();
      expect(typeof result.text).toBe('string');
    });

    it('handles folded strip block scalar (>-)', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('text: >-\n  stripped folded\n');
      expect(result.text.trim()).toBe('stripped folded');
    });

    it('handles block scalar with empty lines inside', () => {
      const ctrl = makeController();
      const result = ctrl._parseSimpleYaml('text: |\n  line1\n\n  line2\n');
      expect(result.text).toContain('line1');
    });

    it('returns empty object for empty input', () => {
      const ctrl = makeController();
      expect(ctrl._parseSimpleYaml('')).toEqual({});
    });
  });

  // -------------------------------------------------------------------------
  // getters — configErrorMessage, steps, currentStep, etc.
  // -------------------------------------------------------------------------

  describe('additional getters', () => {
    it('configErrorMessage returns undefined initially', () => {
      const ctrl = makeController();
      expect(ctrl.configErrorMessage).toBeUndefined();
    });

    it('steps returns the steps array', () => {
      const ctrl = makeController({ steps: ['a', 'b', 'c'] });
      expect(ctrl.steps).toEqual(['a', 'b', 'c']);
    });

    it('apiService returns the injected apiService', () => {
      const ctrl = makeController();
      expect(ctrl.apiService).toBeDefined();
    });

    it('pendingChainedDocuments returns a copy', () => {
      const ctrl = makeController();
      ctrl._pendingChainedDocuments = [{ key: 'doc' }];
      const pending = ctrl.pendingChainedDocuments;
      pending.push({ key: 'extra' });
      expect(ctrl._pendingChainedDocuments).toHaveLength(1);
    });

    it('completedDocumentKeys returns a copy', () => {
      const ctrl = makeController();
      ctrl._completedDocumentKeys = ['doc1'];
      const keys = ctrl.completedDocumentKeys;
      keys.push('doc2');
      expect(ctrl._completedDocumentKeys).toHaveLength(1);
    });

    it('hasCompletedChainedCustomDocuments defaults to false', () => {
      const ctrl = makeController();
      expect(ctrl.hasCompletedChainedCustomDocuments).toBe(false);
    });

    it('contentsConfig defaults to empty object', () => {
      const ctrl = makeController();
      expect(ctrl.contentsConfig).toEqual({});
    });

    it('customFontFamily defaults to null', () => {
      const ctrl = makeController();
      expect(ctrl.customFontFamily).toBeNull();
    });

    it('workspace defaults to undefined', () => {
      const ctrl = makeController();
      expect(ctrl.workspace).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // webviewConfig
  // -------------------------------------------------------------------------

  describe('webviewConfig', () => {
    it('returns empty object when workspace is not set', () => {
      const ctrl = makeController();
      expect(ctrl.webviewConfig).toEqual({});
    });

    it('parses JSON webviewConfig', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { webviewConfig: '{"key":"val"}' } };
      expect(ctrl.webviewConfig.key).toBe('val');
    });

    it('falls back to YAML parsing when JSON fails', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { webviewConfig: 'key: value' } };
      expect(ctrl.webviewConfig.key).toBe('value');
    });

    it('returns empty object for completely invalid content', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { webviewConfig: '{ invalid json !!!' } };
      expect(ctrl.webviewConfig).toBeDefined();
    });

    it('merges contentsConfig over base config', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { webviewConfig: '{"base":"yes"}' } };
      ctrl._contentsConfig = { extra: 'more' };
      expect(ctrl.webviewConfig.base).toBe('yes');
      expect(ctrl.webviewConfig.extra).toBe('more');
    });

    it('uses webviewConfigEN for English language', () => {
      const ctrl = makeController();
      ctrl._languageCode = 'en';
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfigEN: '{"lang":"en"}',
          webviewConfig: '{"lang":"fr"}',
        },
      };
      expect(ctrl.webviewConfig.lang).toBe('en');
    });

    it('returns base config unchanged when contentsConfig is empty', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { webviewConfig: '{"hello":"world"}' } };
      ctrl._contentsConfig = {};
      expect(ctrl.webviewConfig.hello).toBe('world');
    });
  });

  // -------------------------------------------------------------------------
  // advancedDesignConfiguration
  // -------------------------------------------------------------------------

  describe('advancedDesignConfiguration', () => {
    it('returns empty object when not set', () => {
      const ctrl = makeController();
      expect(ctrl.advancedDesignConfiguration).toEqual({});
    });

    it('returns plain object value directly', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { advancedDesignConfiguration: { theme: 'dark' } } };
      expect(ctrl.advancedDesignConfiguration.theme).toBe('dark');
    });

    it('parses JSON string', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { advancedDesignConfiguration: '{"theme":"dark"}' },
      };
      expect(ctrl.advancedDesignConfiguration.theme).toBe('dark');
    });

    it('returns empty object for invalid JSON string', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { advancedDesignConfiguration: '!!invalid!!' },
      };
      expect(ctrl.advancedDesignConfiguration).toEqual({});
    });

    it('returns empty object for array (not a plain object)', () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { advancedDesignConfiguration: [] } };
      expect(ctrl.advancedDesignConfiguration).toEqual({});
    });
  });

  // -------------------------------------------------------------------------
  // formSteps
  // -------------------------------------------------------------------------

  describe('formSteps', () => {
    it('returns empty array when webviewConfig has no form', () => {
      const ctrl = makeController();
      expect(ctrl.formSteps).toEqual([]);
    });

    it('returns parsed form steps', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { webviewConfig: '{"form":[{"page_action":"upload"}]}' },
      };
      expect(ctrl.formSteps).toHaveLength(1);
      expect(ctrl.formSteps[0].page_action).toBe('upload');
    });

    it('filters out null and non-object entries', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: '{"form":[null,{"page_action":"upload"},"str"]}',
        },
      };
      expect(ctrl.formSteps).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------
  // customDocuments / visibleCustomDocuments / currentDocumentKey
  // -------------------------------------------------------------------------

  describe('customDocuments and visibleCustomDocuments', () => {
    it('returns empty arrays when not configured', () => {
      const ctrl = makeController();
      expect(ctrl.customDocuments).toEqual([]);
      expect(ctrl.visibleCustomDocuments).toEqual([]);
    });

    it('returns kycCustomDocuments from dashboardConfiguration', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { kycCustomDocuments: [{ key: 'doc1' }, { key: 'doc2' }] },
      };
      expect(ctrl.customDocuments).toHaveLength(2);
    });

    it('filters out non-object entries from kycCustomDocuments', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { kycCustomDocuments: [null, { key: 'doc1' }, 'str'] },
      };
      expect(ctrl.customDocuments).toHaveLength(1);
    });

    it('excludes chained documents from visibleCustomDocuments', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          kycCustomDocuments: [
            { key: 'stand_alone' },
            { key: 'chained', enableDocumentChain: true, previousDocumentKey: 'stand_alone' },
          ],
        },
      };
      expect(ctrl.visibleCustomDocuments).toHaveLength(1);
      expect(ctrl.visibleCustomDocuments[0].key).toBe('stand_alone');
    });
  });

  describe('currentDocumentKey', () => {
    it('returns undefined when nothing is selected', () => {
      const ctrl = makeController();
      expect(ctrl.currentDocumentKey).toBeUndefined();
    });

    it('returns selectedCustomDocument key when set', () => {
      const ctrl = makeController();
      ctrl._selectedCustomDocument = { key: 'my_custom_doc' };
      expect(ctrl.currentDocumentKey).toBe('my_custom_doc');
    });

    it('returns documentType when no custom document key', () => {
      const ctrl = makeController();
      ctrl._documentType = 'passport';
      expect(ctrl.currentDocumentKey).toBe('passport');
    });
  });

  // -------------------------------------------------------------------------
  // exitChainedDocumentFlow
  // -------------------------------------------------------------------------

  describe('exitChainedDocumentFlow', () => {
    it('resets all chained document state', () => {
      const ctrl = makeController();
      ctrl._activeChainedDocument = { key: 'doc1' };
      ctrl._pendingChainedDocuments = [{ key: 'doc2' }];
      ctrl._selectedChainedDocumentOption = { id: '1' };
      ctrl._selectedCustomDocument = { key: 'custom' };
      ctrl._documentType = 'id_card';
      ctrl._documentCountry = 'FR';

      ctrl.exitChainedDocumentFlow();

      expect(ctrl.activeChainedDocument).toBeUndefined();
      expect(ctrl.pendingChainedDocuments).toEqual([]);
      expect(ctrl.selectedChainedDocumentOption).toBeUndefined();
      expect(ctrl.selectedCustomDocument).toBeUndefined();
      expect(ctrl.documentType).toBeUndefined();
      expect(ctrl.documentCountry).toBeUndefined();
      expect(ctrl.currentStep).toBe(DataleonFlowStep.documentType);
    });
  });

  // -------------------------------------------------------------------------
  // selectChainedDocumentOption
  // -------------------------------------------------------------------------

  describe('selectChainedDocumentOption', () => {
    it('stores the option', () => {
      const ctrl = makeController();
      ctrl.selectChainedDocumentOption({ id: '1', label: 'Option A', internalName: 'opt_a' });
      expect(ctrl.selectedChainedDocumentOption).toEqual({ id: '1', label: 'Option A', internalName: 'opt_a' });
    });

    it('sets documentType from internalName', () => {
      const ctrl = makeController();
      ctrl.selectChainedDocumentOption({ id: '1', internalName: 'tax_notice' });
      expect(ctrl.documentType).toBe('tax_notice');
    });

    it('falls back to activeChainedDocument key when internalName absent', () => {
      const ctrl = makeController();
      ctrl._activeChainedDocument = { key: 'chained_doc' };
      ctrl.selectChainedDocumentOption({ id: '1' });
      expect(ctrl.documentType).toBe('chained_doc');
    });

    it('clears option when called with undefined', () => {
      const ctrl = makeController();
      ctrl.selectChainedDocumentOption({ id: '1', label: 'A' });
      ctrl.selectChainedDocumentOption(undefined);
      expect(ctrl.selectedChainedDocumentOption).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // hasWorldCountryForCustomDocument / hasSelectableCountryForCustomDocument
  // -------------------------------------------------------------------------

  describe('hasWorldCountryForCustomDocument', () => {
    it('returns false for document without countries', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForCustomDocument({ key: 'doc' })).toBe(false);
    });

    it('returns true when world country is in list', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForCustomDocument({
        countries: [{ key: 'world' }, { key: 'FR' }],
      })).toBe(true);
    });

    it('returns false when only specific countries', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForCustomDocument({
        countries: [{ key: 'FR' }, { key: 'DE' }],
      })).toBe(false);
    });

    it('returns false for null input', () => {
      const ctrl = makeController();
      expect(ctrl.hasWorldCountryForCustomDocument(null)).toBe(false);
    });
  });

  describe('hasSelectableCountryForCustomDocument', () => {
    it('returns false for empty countries array', () => {
      const ctrl = makeController();
      expect(ctrl.hasSelectableCountryForCustomDocument({ countries: [] })).toBe(false);
    });

    it('returns true when non-world country group value', () => {
      const ctrl = makeController();
      expect(ctrl.hasSelectableCountryForCustomDocument({
        countries: [{ value: 'FR' }],
      })).toBe(true);
    });

    it('returns false when only world group', () => {
      const ctrl = makeController();
      expect(ctrl.hasSelectableCountryForCustomDocument({
        countries: [{ value: 'world' }],
      })).toBe(false);
    });

    it('returns true when nested country has non-world value', () => {
      const ctrl = makeController();
      expect(ctrl.hasSelectableCountryForCustomDocument({
        countries: [{ value: 'world', countries: [{ value: 'FR' }] }],
      })).toBe(true);
    });

    it('returns false when nested countries are all world', () => {
      const ctrl = makeController();
      expect(ctrl.hasSelectableCountryForCustomDocument({
        countries: [{ value: 'world', countries: [{ value: 'world' }] }],
      })).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // shouldSkipCountryStepForCustomDocument
  // -------------------------------------------------------------------------

  describe('shouldSkipCountryStepForCustomDocument', () => {
    it('returns true when world only and no selectable countries', () => {
      const ctrl = makeController();
      const doc = { countries: [{ key: 'world', value: 'world' }] };
      expect(ctrl.shouldSkipCountryStepForCustomDocument(doc)).toBe(true);
    });

    it('returns false when selectable countries exist', () => {
      const ctrl = makeController();
      const doc = { countries: [{ key: 'world', value: 'world' }, { value: 'FR' }] };
      expect(ctrl.shouldSkipCountryStepForCustomDocument(doc)).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // getFlowStepTrigger / matchesPreviousDocumentKey / matchesPreviousStepTriggerOptionValues
  // -------------------------------------------------------------------------

  describe('getFlowStepTrigger', () => {
    it('returns null for null', () => {
      const ctrl = makeController();
      expect(ctrl.getFlowStepTrigger(null)).toBeNull();
    });

    it('returns null for non-step key', () => {
      const ctrl = makeController();
      expect(ctrl.getFlowStepTrigger('identity')).toBeNull();
    });

    it('parses __step__:N', () => {
      const ctrl = makeController();
      expect(ctrl.getFlowStepTrigger('__step__:3')).toBe(3);
    });

    it('returns null for __step__:NaN', () => {
      const ctrl = makeController();
      expect(ctrl.getFlowStepTrigger('__step__:abc')).toBeNull();
    });
  });

  describe('matchesPreviousDocumentKey', () => {
    it('returns false for null previousDocumentKey', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey(null, 'id_card', 0)).toBe(false);
    });

    it('returns true for exact match', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey('passport', 'passport', 0)).toBe(true);
    });

    it('returns false for non-matching key', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey('passport', 'id_card', 0)).toBe(false);
    });

    it('maps "id" alias to id_card', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey('id', 'id_card', 0)).toBe(true);
    });

    it('maps "id" alias to passport', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey('id', 'passport', 0)).toBe(true);
    });

    it('uses step trigger for __step__: prefix', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousDocumentKey('__step__:2', 'any_doc', 2)).toBe(true);
      expect(ctrl.matchesPreviousDocumentKey('__step__:2', 'any_doc', 1)).toBe(false);
    });
  });

  describe('matchesPreviousStepTriggerOptionValues', () => {
    it('returns true when array is empty', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousStepTriggerOptionValues([], 'doc', 'opt1')).toBe(true);
    });

    it('returns true when array is null', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousStepTriggerOptionValues(null, 'doc', 'opt1')).toBe(true);
    });

    it('returns true when trigger matches docKey::selectedId', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousStepTriggerOptionValues(['doc::opt1'], 'doc', 'opt1')).toBe(true);
    });

    it('returns false when no trigger matches', () => {
      const ctrl = makeController();
      expect(ctrl.matchesPreviousStepTriggerOptionValues(['doc::opt2'], 'doc', 'opt1')).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // getDocumentDisplayName
  // -------------------------------------------------------------------------

  describe('getDocumentDisplayName', () => {
    it('returns the key when no validators configured', () => {
      const ctrl = makeController();
      expect(ctrl.getDocumentDisplayName('id_card', 'fr')).toBe('id_card');
    });

    it('returns empty string for null key', () => {
      const ctrl = makeController();
      expect(ctrl.getDocumentDisplayName(null, 'fr')).toBe('');
    });

    it('returns name from validators', () => {
      const ctrl = makeController();
      ctrl._requestConfig = {
        properties_validators: [{ key: 'id_card', name: 'Carte nationale' }],
      };
      expect(ctrl.getDocumentDisplayName('id_card', 'fr')).toBe('Carte nationale');
    });

    it('returns displayNameFR for French', () => {
      const ctrl = makeController();
      ctrl._requestConfig = {
        properties_validators: [{ key: 'id_card', displayNameFR: 'Carte', displayNameEN: 'Card' }],
      };
      expect(ctrl.getDocumentDisplayName('id_card', 'fr')).toBe('Carte');
    });

    it('returns displayNameEN for English', () => {
      const ctrl = makeController();
      ctrl._requestConfig = {
        properties_validators: [{ key: 'id_card', displayNameFR: 'Carte', displayNameEN: 'Card' }],
      };
      expect(ctrl.getDocumentDisplayName('id_card', 'en')).toBe('Card');
    });
  });

  // -------------------------------------------------------------------------
  // formStepForAction
  // -------------------------------------------------------------------------

  describe('formStepForAction', () => {
    it('returns undefined when no form steps configured', () => {
      const ctrl = makeController();
      expect(ctrl.formStepForAction('upload')).toBeUndefined();
    });

    it('returns the matching step', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          webviewConfig: '{"form":[{"page_action":"upload"},{"page_action":"submit"}]}',
        },
      };
      expect(ctrl.formStepForAction('upload').page_action).toBe('upload');
    });

    it('returns undefined for unknown action', () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: { webviewConfig: '{"form":[{"page_action":"upload"}]}' },
      };
      expect(ctrl.formStepForAction('unknown')).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // handleCaptureClose
  // -------------------------------------------------------------------------

  describe('handleCaptureClose', () => {
    it('navigates to chainedCustomDocument when activeChainedDocument is set', () => {
      const ctrl = makeController();
      ctrl._activeChainedDocument = { key: 'doc' };
      ctrl.goToStep(DataleonFlowStep.document);
      ctrl.handleCaptureClose();
      expect(ctrl.currentStep).toBe(DataleonFlowStep.chainedCustomDocument);
    });

    it('calls previousStep in normal document flow', () => {
      const ctrl = makeController();
      const initialIndex = ctrl.currentIndex;
      ctrl.nextStep();
      const indexBeforeClose = ctrl.currentIndex;
      ctrl.handleCaptureClose();
      expect(ctrl.currentIndex).toBe(indexBeforeClose - 1);
    });

    it('navigates to documentType for world-country passport', () => {
      const ctrl = makeController();
      ctrl._documentType = 'passport';
      ctrl._documentCountry = '';
      ctrl._workspace = {
        dashboardConfiguration: { kycCountries: { passport: [{ key: 'world' }] } },
      };
      ctrl.goToStep(DataleonFlowStep.document);
      ctrl.handleCaptureClose();
      expect(ctrl.currentStep).toBe(DataleonFlowStep.documentType);
    });
  });

  // -------------------------------------------------------------------------
  // saveStepResult
  // -------------------------------------------------------------------------

  describe('saveStepResult', () => {
    it('stores and retrieves step results', () => {
      const ctrl = makeController();
      ctrl.saveStepResult('welcome', { seen: true });
      expect(ctrl.stepResults.get('welcome')).toEqual({ seen: true });
    });
  });

  // -------------------------------------------------------------------------
  // NC-04 — fetchConfig error message sanitization
  // -------------------------------------------------------------------------

  describe('fetchConfig error handling — NC-04', () => {
    it('uses e.message not e.toString()', async () => {
      const ctrl = makeController({
        apiService: {
          fetchRequestConfig: jest.fn().mockRejectedValue(new Error('Connection refused')),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.configErrorMessage).toBe('Connection refused');
      expect(ctrl.configErrorMessage).not.toMatch(/^Error:/);
    });

    it('uses generic fallback when error has no message', async () => {
      const ctrl = makeController({
        apiService: {
          fetchRequestConfig: jest.fn().mockRejectedValue({}),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.configErrorMessage).toBe('An error occurred');
    });

    it('navigates to alreadyProcessed on 403', async () => {
      const { DataleonApiException } = require('../../src/services/DataleonApiService');
      const ctrl = makeController({
        apiService: {
          fetchRequestConfig: jest.fn().mockRejectedValue(new DataleonApiException('Forbidden', 403)),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe(DataleonFlowStep.alreadyProcessed);
    });

    it('navigates to error step for non-403 api error', async () => {
      const { DataleonApiException } = require('../../src/services/DataleonApiService');
      const ctrl = makeController({
        apiService: {
          fetchRequestConfig: jest.fn().mockRejectedValue(new DataleonApiException('Server error', 500)),
          fetchContentsConfig: jest.fn().mockResolvedValue({}),
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe(DataleonFlowStep.error);
    });
  });

  // -------------------------------------------------------------------------
  // NC-07 — _loadCustomFonts font URL origin validation
  // -------------------------------------------------------------------------

  describe('_loadCustomFonts — NC-07', () => {
    it('returns early when customFontEnabled is false', async () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { customFontEnabled: false, fontNormalKey: 'font.ttf' } };
      await ctrl._loadCustomFonts();
      expect(ctrl.customFontFamily).toBeNull();
    });

    it('returns early when fontNormalKey is missing', async () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { customFontEnabled: true } };
      await ctrl._loadCustomFonts();
      expect(ctrl.customFontFamily).toBeNull();
    });

    it('returns early when fontNormalKey is whitespace only', async () => {
      const ctrl = makeController();
      ctrl._workspace = { dashboardConfiguration: { customFontEnabled: true, fontNormalKey: '   ' } };
      await ctrl._loadCustomFonts();
      expect(ctrl.customFontFamily).toBeNull();
    });

    it('rejects external URL from disallowed origin', async () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          customFontEnabled: true,
          fontNormalKey: 'https://evil.com/malicious.ttf',
        },
      };
      await ctrl._loadCustomFonts();
      expect(ctrl.customFontFamily).toBeNull();
    });

    it('returns early when expo-font is not available', async () => {
      const ctrl = makeController();
      ctrl._workspace = {
        dashboardConfiguration: {
          customFontEnabled: true,
          fontNormalKey: 'https://customer-assets.eu-west-1.dataleon.ai/font.ttf',
        },
      };
      await ctrl._loadCustomFonts();
      expect(ctrl.customFontFamily).toBeNull();
    });
  });
});
