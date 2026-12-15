// Parité avec le SDK Flutter 2.0.13 : branding de chargement (/config/chart),
// marque blanche, champs d'identité des captures, conditionStatus et polices.
import { DataleonFlowController } from '../../src/flow/DataleonFlowController';
import { DataleonConfig } from '../../src/core/DataleonConfig';
import { DataleonFlowStep } from '../../src/flow/DataleonFlowStep';
import { DataleonApiException } from '../../src/services/DataleonApiService';

const mockLoadAsync = jest.fn();
jest.mock('expo-font', () => ({ loadAsync: (...args) => mockLoadAsync(...args) }), { virtual: true });

function makeApi(overrides = {}) {
  return {
    fetchChartConfig: jest.fn().mockResolvedValue({}),
    fetchContentsConfig: jest.fn().mockResolvedValue({}),
    fetchRequestConfig: jest.fn().mockResolvedValue({
      error: false,
      result: { metadata: { workspace: '{}', language: 'fra' } },
    }),
    generateSignedGetUrl: jest.fn().mockRejectedValue(new Error('no signed url')),
    dispose: jest.fn(),
    ...overrides,
  };
}

function makeController(apiOverrides = {}, configOverrides = {}) {
  const config = new DataleonConfig({ sessionId: 's', token: 'tok', ...configOverrides });
  const apiService = makeApi(apiOverrides);
  return { ctrl: new DataleonFlowController({ config, apiService }), apiService };
}

function withWorkspace(ctrl, dashboardConfiguration, result = {}) {
  ctrl._workspace = { dashboardConfiguration };
  ctrl._requestConfig = { result };
  return ctrl;
}

async function runFetchConfig(ctrl) {
  const promise = ctrl.fetchConfig();
  await jest.runAllTimersAsync();
  await promise;
}

beforeEach(() => {
  mockLoadAsync.mockReset();
});

describe('static helpers', () => {
  it('normalizeLanguage maps ISO3 codes to ISO2 and lowercases', () => {
    expect(DataleonFlowController.normalizeLanguage('FRA')).toBe('fr');
    expect(DataleonFlowController.normalizeLanguage('spa')).toBe('es');
    expect(DataleonFlowController.normalizeLanguage('EN')).toBe('en');
  });

  it('sanitizeLogoUrl keeps https, upgrades http and rejects other schemes', () => {
    const s = DataleonFlowController.sanitizeLogoUrl;
    expect(s('https://cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
    expect(s('http://cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
    expect(s('javascript:alert(1)')).toBeNull();
    expect(s('data:image/png;base64,AAAA')).toBeNull();
    expect(s('file:///etc/passwd')).toBeNull();
    expect(s('//evil.com/x.png')).toBeNull();
    expect(s('  ')).toBeNull();
    expect(s(null)).toBeNull();
  });

  it('sanitizeLogoUrl resolves relative paths on customer-assets', () => {
    expect(DataleonFlowController.sanitizeLogoUrl('/ws/logo.png'))
      .toBe('https://customer-assets.eu-west-1.dataleon.ai/ws/logo.png');
  });

  it('kycModeFromFormType maps upload/image/video and defaults to advanced', () => {
    const m = DataleonFlowController.kycModeFromFormType;
    expect(m('upload')).toBe('simple');
    expect(m('image')).toBe('advanced');
    expect(m('video')).toBe('full');
    expect(m(undefined)).toBe('advanced');
  });
});

describe('initial language', () => {
  it('starts from config.initialLanguage', () => {
    const { ctrl } = makeController({}, { initialLanguage: 'en' });
    expect(ctrl.languageCode).toBe('en');
  });
});

describe('captureRequestFields', () => {
  it('includes request_id, account_id, workspace_id and mode', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, { kycIndividualFormType: 'video' }, { id: 'req', accountId: 'acc', workspaceId: 'ws' });
    expect(ctrl.captureRequestFields).toEqual({
      request_id: 'req', account_id: 'acc', workspace_id: 'ws', mode: 'full',
    });
  });

  it('omits missing identifiers and defaults mode to advanced', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, {}, { id: '' });
    expect(ctrl.captureRequestFields).toEqual({ mode: 'advanced' });
  });
});

describe('hideDataleonBranding', () => {
  it('is false and the workspace unresolved before the request config', () => {
    const { ctrl } = makeController();
    expect(ctrl.isWorkspaceResolved).toBe(false);
    expect(ctrl.hideDataleonBranding).toBe(false);
  });

  it('reads advancedDesignConfiguration first (object or JSON string)', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, {
      advancedDesignConfiguration: JSON.stringify({ hideDataleonBranding: true }),
      hideDataleonBranding: false,
    });
    expect(ctrl.isWorkspaceResolved).toBe(true);
    expect(ctrl.hideDataleonBranding).toBe(true);
  });

  it('falls back to the dashboardConfiguration root, accepting string booleans', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, { hideDataleonBranding: ' TRUE ' });
    expect(ctrl.hideDataleonBranding).toBe(true);
  });

  it('falls back to the public chart config', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, { hideDataleonBranding: 'maybe' });
    ctrl._brandingHideDataleon = true;
    expect(ctrl.hideDataleonBranding).toBe(true);
  });
});

describe('conditionStatus', () => {
  const docs = [
    { key: 'visible' },
    { key: 'hidden', conditionStatus: false },
    { key: 'chained', enableDocumentChain: true, previousDocumentKey: 'visible' },
  ];

  it('visibleCustomDocuments hides deactivated and chained documents', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, { kycCustomDocuments: docs });
    expect(ctrl.visibleCustomDocuments.map((d) => d.key)).toEqual(['visible']);
  });

  it('isCustomDocumentConditionMet is true unless explicitly false', () => {
    const { ctrl } = makeController();
    expect(ctrl.isCustomDocumentConditionMet({})).toBe(true);
    expect(ctrl.isCustomDocumentConditionMet({ conditionStatus: true })).toBe(true);
    expect(ctrl.isCustomDocumentConditionMet({ conditionStatus: false })).toBe(false);
    expect(ctrl.isCustomDocumentConditionMet(undefined)).toBe(true);
  });

  it('a skipped chained document counts as done and queues its children', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, {
      kycCustomDocuments: [
        { key: 'a' },
        { key: 'b', enableDocumentChain: true, previousDocumentKey: 'a', conditionStatus: false },
        { key: 'c', enableDocumentChain: true, previousDocumentKey: 'b' },
      ],
    });
    ctrl.selectDocumentType('a', { key: 'a' });

    expect(ctrl.completeCurrentDocumentAndContinue()).toBe(true);
    expect(ctrl.completedDocumentKeys).toEqual(['a', 'b']);
    expect(ctrl.activeChainedDocument.key).toBe('c');
    expect(ctrl.currentStep).toBe(DataleonFlowStep.chainedCustomDocument);
  });

  it('ends the chain when every remaining document is deactivated', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, {
      kycCustomDocuments: [
        { key: 'a' },
        { key: 'b', enableDocumentChain: true, previousDocumentKey: 'a', conditionStatus: false },
      ],
    });
    ctrl.selectDocumentType('a', { key: 'a' });
    expect(ctrl.completeCurrentDocumentAndContinue()).toBe(false);
    expect(ctrl.completedDocumentKeys).toEqual(['a', 'b']);
    expect(ctrl.pendingChainedDocuments).toEqual([]);
  });

  it('a deactivated document still advances __step__:N triggers', () => {
    const { ctrl } = makeController();
    withWorkspace(ctrl, {
      kycCustomDocuments: [
        { key: 'a' },
        { key: 'b', enableDocumentChain: true, previousDocumentKey: 'a', conditionStatus: false },
        { key: 'c', enableDocumentChain: true, previousDocumentKey: '__step__:2' },
      ],
    });
    ctrl.selectDocumentType('a', { key: 'a' });
    expect(ctrl.completeCurrentDocumentAndContinue()).toBe(true);
    expect(ctrl.activeChainedDocument.key).toBe('c');
  });
});

describe('loading sequence', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the spinner until /config/chart resolves, then the bar from 0', async () => {
    let resolveChart;
    const { ctrl } = makeController({
      fetchChartConfig: jest.fn(() => new Promise((r) => { resolveChart = r; })),
    });
    const promise = ctrl.fetchConfig();
    expect(ctrl.isChartResolved).toBe(false);
    ctrl.updateProgress(40);
    expect(ctrl.loadingMessageKey).toBe('');

    resolveChart({});
    await jest.runAllTimersAsync();
    await promise;
    expect(ctrl.isChartResolved).toBe(true);
    expect(ctrl.currentStep).toBe(DataleonFlowStep.welcome);
  });

  it('stores sanitized branding and the early language from the chart', async () => {
    let language;
    const { ctrl } = makeController({
      fetchChartConfig: jest.fn().mockResolvedValue({
        languageApp: 'eng',
        logoURLApp: 'http://cdn.example.com/logo.png',
        principalColor: ' #FF0000 ',
        applicationName: ' Acme ',
        hideDataleonBranding: 'true',
      }),
      fetchContentsConfig: jest.fn(async () => {
        language = ctrl.languageCode;
        return {};
      }),
    });
    await runFetchConfig(ctrl);
    expect(language).toBe('en');
    expect(ctrl.brandingLogoUrl).toBe('https://cdn.example.com/logo.png');
    expect(ctrl.brandingPrincipalColor).toBe('#FF0000');
    expect(ctrl.brandingAppName).toBe('Acme');
    expect(ctrl.hideDataleonBranding).toBe(true);
    // Langue définitive : celle de la requête.
    expect(ctrl.languageCode).toBe('fr');
  });

  it('continues without branding when /config/chart fails', async () => {
    const { ctrl } = makeController({
      fetchChartConfig: jest.fn().mockRejectedValue(new Error('down')),
    });
    await runFetchConfig(ctrl);
    expect(ctrl.isChartResolved).toBe(true);
    expect(ctrl.brandingLogoUrl).toBeNull();
    expect(ctrl.currentStep).toBe(DataleonFlowStep.welcome);
  });

  it('shows content → request → theme → ready messages in order', async () => {
    const { ctrl } = makeController();
    const seen = [];
    ctrl.addListener(() => {
      const key = ctrl.loadingMessageKey;
      if (key && seen[seen.length - 1] !== key) seen.push(key);
    });
    await runFetchConfig(ctrl);
    expect(seen).toEqual(['content', 'request', 'theme', 'ready']);
    expect(ctrl.progress).toBe(100);
  });

  it('calls contents before the request config', async () => {
    const order = [];
    const { ctrl } = makeController({
      fetchContentsConfig: jest.fn(async () => { order.push('contents'); return {}; }),
      fetchRequestConfig: jest.fn(async () => {
        order.push('request');
        return { result: { metadata: { workspace: '{}' } } };
      }),
    });
    await runFetchConfig(ctrl);
    expect(order).toEqual(['contents', 'request']);
  });

  it('re-resolves the contents slice with the definitive language', async () => {
    const { ctrl } = makeController({
      fetchChartConfig: jest.fn().mockResolvedValue({ languageApp: 'en' }),
      fetchContentsConfig: jest.fn().mockResolvedValue({ en: { title: 'EN' }, fr: { title: 'FR' } }),
    });
    await runFetchConfig(ctrl);
    expect(ctrl.contentsConfig).toEqual({ title: 'FR' });
  });

  it('goes to alreadyProcessed on a 403', async () => {
    const { ctrl } = makeController({
      fetchRequestConfig: jest.fn().mockRejectedValue(new DataleonApiException('x', 403)),
    });
    await runFetchConfig(ctrl);
    expect(ctrl.currentStep).toBe(DataleonFlowStep.alreadyProcessed);
  });

  it('reset clears the branding state', async () => {
    const { ctrl } = makeController({
      fetchChartConfig: jest.fn().mockResolvedValue({ applicationName: 'Acme' }),
    });
    await runFetchConfig(ctrl);
    ctrl.reset();
    expect(ctrl.isChartResolved).toBe(false);
    expect(ctrl.brandingAppName).toBeNull();
    expect(ctrl.loadingMessageKey).toBe('');
    expect(ctrl.progress).toBe(0);
  });
});

describe('custom fonts', () => {
  function fontController(advanced, apiOverrides) {
    const { ctrl, apiService } = makeController(apiOverrides);
    withWorkspace(ctrl, { advancedDesignConfiguration: { customFontEnabled: true, ...advanced } });
    return { ctrl, apiService };
  }

  it('loads each weight under its own family, TTF first, via a signed URL', async () => {
    mockLoadAsync.mockResolvedValue();
    const { ctrl, apiService } = fontController(
      { fontTinyKey: 'ws/light.woff2', fontNormalKey: 'ws/regular.ttf', fontBoldKey: 'ws/bold.ttf' },
      { generateSignedGetUrl: jest.fn(async ({ objectName }) => ({ signed_url: `https://s3.example/${objectName}?sig` })) },
    );
    await ctrl._loadCustomFonts();

    expect(apiService.generateSignedGetUrl).toHaveBeenCalledWith({
      objectName: 'ws/light.ttf', bucket: 'yap-assets-customer',
    });
    expect(mockLoadAsync).toHaveBeenCalledWith({ 'DataleonCustom-Light': { uri: 'https://s3.example/ws/light.ttf?sig' } });
    expect(mockLoadAsync).toHaveBeenCalledWith({ DataleonCustom: { uri: 'https://s3.example/ws/regular.ttf?sig' } });
    expect(ctrl.customFontFamily).toBe('DataleonCustom');
    expect(ctrl.customFontFamilies).toEqual({
      light: 'DataleonCustom-Light', normal: 'DataleonCustom', bold: 'DataleonCustom-Bold',
    });
  });

  it('falls back to the original format, then to the public customer-assets URL', async () => {
    mockLoadAsync
      .mockRejectedValueOnce(new Error('no ttf'))
      .mockResolvedValueOnce();
    const { ctrl } = fontController({ fontNormalKey: 'ws/regular.woff2' });
    await ctrl._loadCustomFonts();
    expect(mockLoadAsync.mock.calls.map((c) => c[0].DataleonCustom.uri)).toEqual([
      'https://customer-assets.eu-west-1.dataleon.ai/ws/regular.ttf',
      'https://customer-assets.eu-west-1.dataleon.ai/ws/regular.woff2',
    ]);
    expect(ctrl.customFontFamily).toBe('DataleonCustom');
  });

  it('ignores keys pointing outside customer-assets', async () => {
    const { ctrl } = fontController({ fontNormalKey: 'https://evil.com/x.ttf' });
    await ctrl._loadCustomFonts();
    expect(mockLoadAsync).not.toHaveBeenCalled();
    expect(ctrl.customFontFamily).toBeNull();
  });

  it('uses the bold family when only bold is provided', async () => {
    mockLoadAsync.mockResolvedValue();
    const { ctrl } = fontController({ fontBoldKey: 'ws/bold.ttf' });
    await ctrl._loadCustomFonts();
    expect(ctrl.customFontFamily).toBe('DataleonCustom-Bold');
  });
});
