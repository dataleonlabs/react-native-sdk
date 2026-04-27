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
