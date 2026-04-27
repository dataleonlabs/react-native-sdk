import * as SDK from '../src/index';

describe('SDK exports', () => {
  it('exports DataleonConfig', () => {
    expect(SDK.DataleonConfig).toBeDefined();
  });
  it('exports DataleonStatus', () => {
    expect(SDK.DataleonStatus).toBeDefined();
  });
  it('exports parseDataleonSession', () => {
    expect(typeof SDK.parseDataleonSession).toBe('function');
  });
  it('exports DataleonApiService', () => {
    expect(SDK.DataleonApiService).toBeDefined();
  });
  it('exports DataleonApiException', () => {
    expect(SDK.DataleonApiException).toBeDefined();
  });
  it('exports DataleonFlowStep', () => {
    expect(SDK.DataleonFlowStep).toBeDefined();
  });
  it('exports DEFAULT_FLOW_STEPS', () => {
    expect(Array.isArray(SDK.DEFAULT_FLOW_STEPS)).toBe(true);
  });
  it('exports DataleonFlowController', () => {
    expect(SDK.DataleonFlowController).toBeDefined();
  });
  it('exports t', () => {
    expect(typeof SDK.t).toBe('function');
  });
  it('exports enrichCustomDoc', () => {
    expect(typeof SDK.enrichCustomDoc).toBe('function');
  });
  it('exports customDocLabel', () => {
    expect(typeof SDK.customDocLabel).toBe('function');
  });
  it('exports DataleonFlowScreen', () => {
    expect(SDK.DataleonFlowScreen).toBeDefined();
  });
});
