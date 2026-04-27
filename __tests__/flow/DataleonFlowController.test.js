import { DataleonFlowController } from '../../src/flow/DataleonFlowController';
import { DataleonConfig } from '../../src/core/DataleonConfig';
import { DataleonStatus } from '../../src/core/DataleonStatus';
import { DataleonFlowStep, DEFAULT_FLOW_STEPS } from '../../src/flow/DataleonFlowStep';

global.fetch = jest.fn();

function makeController(overrides = {}) {
  const config = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
  const mockApiService = {
    fetchToken: jest.fn().mockResolvedValue({ token: 'tok' }),
    fetchRequestConfig: jest.fn().mockResolvedValue({
      error: false,
      result: { metadata: { workspace: '{}', language: 'en' } },
    }),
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
    it('transitions to welcome on success', async () => {
      const ctrl = makeController();
      ctrl.start();
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe('welcome');
      expect(ctrl.isLoading).toBe(false);
    });

    it('sets language from config', async () => {
      const ctrl = makeController();
      await ctrl.fetchConfig();
      expect(ctrl.languageCode).toBe('en');
    });

    it('transitions to error on fetch failure', async () => {
      const config = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchToken: jest.fn().mockRejectedValue(new Error('network')),
          config,
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe('error');
    });

    it('transitions to alreadyProcessed when config.error is true', async () => {
      const config = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchToken: jest.fn().mockResolvedValue({ token: 't' }),
          fetchRequestConfig: jest.fn().mockResolvedValue({ error: true, message: 'done' }),
          config,
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(ctrl.currentStep).toBe('alreadyProcessed');
    });

    it('retries token fetch up to 3 times', async () => {
      const config = new DataleonConfig({ sessionId: 's', apiKey: 'k' });
      const fetchToken = jest.fn()
        .mockRejectedValueOnce(new Error('fail1'))
        .mockRejectedValueOnce(new Error('fail2'))
        .mockResolvedValueOnce({ token: 'tok' });
      config._sessionToken = 'tok'; // simulate token being set
      const ctrl = new DataleonFlowController({
        config,
        apiService: {
          fetchToken,
          fetchRequestConfig: jest.fn().mockResolvedValue({
            error: false,
            result: { metadata: {} },
          }),
          config,
          dispose: jest.fn(),
        },
      });
      await ctrl.fetchConfig();
      expect(fetchToken).toHaveBeenCalledTimes(3);
      expect(ctrl.currentStep).toBe('welcome');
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
  });
});
