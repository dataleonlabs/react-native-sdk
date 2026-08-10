import { DataleonFlowStep, DEFAULT_FLOW_STEPS } from '../../src/flow/DataleonFlowStep';

describe('DataleonFlowStep', () => {
  it('defines all expected steps', () => {
    expect(DataleonFlowStep.loading).toBe('loading');
    expect(DataleonFlowStep.alreadyProcessed).toBe('alreadyProcessed');
    expect(DataleonFlowStep.error).toBe('error');
    expect(DataleonFlowStep.welcome).toBe('welcome');
    expect(DataleonFlowStep.cameraPermission).toBe('cameraPermission');
    expect(DataleonFlowStep.documentType).toBe('documentType');
    expect(DataleonFlowStep.documentCountry).toBe('documentCountry');
    expect(DataleonFlowStep.document).toBe('document');
    expect(DataleonFlowStep.chainedDocumentIntro).toBe('chainedDocumentIntro');
    expect(DataleonFlowStep.chainedCustomDocument).toBe('chainedCustomDocument');
    expect(DataleonFlowStep.selfie).toBe('selfie');
    expect(DataleonFlowStep.review).toBe('review');
    expect(DataleonFlowStep.submitting).toBe('submitting');
    expect(DataleonFlowStep.success).toBe('success');
  });

  it('is frozen', () => {
    expect(Object.isFrozen(DataleonFlowStep)).toBe(true);
  });

  it('has 14 steps', () => {
    expect(Object.keys(DataleonFlowStep)).toHaveLength(14);
  });
});

describe('DEFAULT_FLOW_STEPS', () => {
  it('is an array of 14 steps', () => {
    expect(DEFAULT_FLOW_STEPS).toHaveLength(14);
  });

  it('starts with loading', () => {
    expect(DEFAULT_FLOW_STEPS[0]).toBe('loading');
  });

  it('ends with success', () => {
    expect(DEFAULT_FLOW_STEPS[DEFAULT_FLOW_STEPS.length - 1]).toBe('success');
  });

  it('contains all DataleonFlowStep values', () => {
    const values = Object.values(DataleonFlowStep);
    for (const v of values) {
      expect(DEFAULT_FLOW_STEPS).toContain(v);
    }
  });
});
