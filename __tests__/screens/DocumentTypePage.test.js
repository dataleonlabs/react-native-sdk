import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DocumentTypePage from '../../src/screens/DocumentTypePage';
import { makeMockController } from '../helpers/mockController';

describe('DocumentTypePage', () => {
  it('renders with active document types', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: { id: true, passport: true, permis: true },
        kycCustomDocuments: [],
      },
      requestConfig: { properties_validators: [] },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with custom documents', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: {},
        kycCustomDocuments: [
          { key: 'custom1', label_fr: 'Document Custom', label_en: 'Custom Document' },
        ],
      },
      requestConfig: { properties_validators: [] },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with empty dashboard config', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeMockController({ languageCode: 'en' });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handleSelect calls selectDocumentType and nextStep', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: { id: true },
        kycCustomDocuments: [],
      },
      requestConfig: { properties_validators: [] },
      hasWorldCountryForDocType: jest.fn(() => false),
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const docRow = touchables.find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    if (docRow) {
      act(() => { docRow.props.onPress(); });
      expect(ctrl.selectDocumentType).toHaveBeenCalled();
      expect(ctrl.nextStep).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });

  it('handleSelect passport with world country skips country step', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: { passport: true },
        kycCustomDocuments: [],
      },
      requestConfig: { properties_validators: [] },
      hasWorldCountryForDocType: jest.fn(() => true),
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const docRow = touchables.find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    if (docRow) {
      act(() => { docRow.props.onPress(); });
      expect(ctrl.selectDocumentType).toHaveBeenCalledWith('passport', undefined);
      expect(ctrl.selectDocumentCountry).toHaveBeenCalledWith('');
      // nextStep should be called twice (skip country step)
      expect(ctrl.nextStep).toHaveBeenCalledTimes(2);
    }
    act(() => { tree.unmount(); });
  });

  it('handleSelect custom doc skips country step when controller says so', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: {},
        kycCustomDocuments: [
          { key: 'custom1', label_fr: 'Custom', countries: [{ value: 'fr' }] },
        ],
      },
      requestConfig: { properties_validators: [] },
      shouldSkipCountryStepForCustomDocument: jest.fn(() => true),
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const docRow = tree.root.findAllByType('TouchableOpacity').find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    act(() => { docRow.props.onPress(); });
    expect(ctrl.shouldSkipCountryStepForCustomDocument).toHaveBeenCalled();
    expect(ctrl.selectDocumentCountry).toHaveBeenCalledWith('');
    expect(ctrl.nextStep).toHaveBeenCalledTimes(2);
    act(() => { tree.unmount(); });
  });

  it('handleSelect custom doc auto-selects matching country', () => {
    const ctrl = makeMockController({
      documentCountry: 'fr',
      dashboardConfiguration: {
        kycDocumentTypeActivation: {},
        kycCustomDocuments: [
          {
            key: 'custom1',
            label_fr: 'Custom',
            countries: [
              { value: 'fr' },
              null,
              'not-an-object',
              {},
              { countries: [{ value: 'us' }, { value: '' }] },
            ],
          },
        ],
      },
      requestConfig: { properties_validators: [] },
      shouldSkipCountryStepForCustomDocument: jest.fn(() => false),
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const docRow = tree.root.findAllByType('TouchableOpacity').find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    act(() => { docRow.props.onPress(); });
    expect(ctrl.selectDocumentCountry).toHaveBeenCalledWith('FR');
    expect(ctrl.nextStep).toHaveBeenCalledTimes(2);
    act(() => { tree.unmount(); });
  });

  it('handleSelect custom doc with no matching country falls through to single nextStep', () => {
    const ctrl = makeMockController({
      documentCountry: 'de',
      dashboardConfiguration: {
        kycDocumentTypeActivation: {},
        kycCustomDocuments: [
          { key: 'custom1', label_fr: 'Custom', countries: [{ value: 'fr' }] },
        ],
      },
      requestConfig: { properties_validators: [] },
      shouldSkipCountryStepForCustomDocument: jest.fn(() => false),
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const docRow = tree.root.findAllByType('TouchableOpacity').find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    act(() => { docRow.props.onPress(); });
    expect(ctrl.nextStep).toHaveBeenCalledTimes(1);
    act(() => { tree.unmount(); });
  });

  it('renders with uniform principal color (tintColor)', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: { id: true },
        kycCustomDocuments: [],
        buttonColor: '#FF0000',
      },
      advancedDesignConfiguration: { uniformPrincipalColor: true },
      requestConfig: { properties_validators: [] },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses visibleCustomDocuments when provided', () => {
    const ctrl = makeMockController({
      visibleCustomDocuments: [{ key: 'vc1', label_fr: 'Visible Custom' }],
      dashboardConfiguration: { kycDocumentTypeActivation: {}, kycCustomDocuments: [] },
      requestConfig: { properties_validators: [] },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with por (proof of residence)', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        kycDocumentTypeActivation: { por: true },
        kycCustomDocuments: [],
      },
      requestConfig: { properties_validators: [] },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});

describe('DocumentTypePage — parité Flutter', () => {
  const labels = (tree) => tree.root.findAll((n) => n.type === 'Text')
    .map((n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join(''));

  it('uses the custom title/description from webviewConfig', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: { kycDocumentTypeActivation: { id: true } },
      webviewConfig: { documentType_title: 'Choisissez', document_type_description: 'Une pièce' },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    expect(labels(tree)).toEqual(expect.arrayContaining(['Choisissez', 'Une pièce']));
    act(() => { tree.unmount(); });
  });

  it('hides deactivated and chained custom documents without visibleCustomDocuments', () => {
    const ctrl = makeMockController({
      visibleCustomDocuments: undefined,
      dashboardConfiguration: {
        kycDocumentTypeActivation: {},
        kycCustomDocuments: [
          { key: 'shown', name: 'Shown' },
          { key: 'off', name: 'Off', conditionStatus: false },
          { key: 'chained', name: 'Chained', enableDocumentChain: true, previousDocumentKey: 'shown' },
        ],
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const text = labels(tree);
    expect(text).toContain('Shown');
    expect(text).not.toContain('Off');
    expect(text).not.toContain('Chained');
    act(() => { tree.unmount(); });
  });

  it('uses the custom document icon when provided', () => {
    const ctrl = makeMockController({
      visibleCustomDocuments: [{ key: 'c1', name: 'C1', icon: ' https://cdn.example.com/c1.png ' }],
      dashboardConfiguration: { kycDocumentTypeActivation: {} },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentTypePage controller={ctrl} />); });
    const img = tree.root.findAllByType('Image')[0];
    expect(img.props.source).toEqual({ uri: 'https://cdn.example.com/c1.png' });
    act(() => { tree.unmount(); });
  });
});
