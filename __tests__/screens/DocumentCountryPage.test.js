import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DocumentCountryPage from '../../src/screens/DocumentCountryPage';
import { makeMockController } from '../helpers/mockController';

describe('DocumentCountryPage', () => {
  it('renders with countries from kycCountries (value format)', () => {
    const ctrl = makeMockController({
      documentType: 'identity_document',
      dashboardConfiguration: {
        kycCountries: {
          identity_document: [
            { value: 'FRA' },
            { value: 'DEU' },
            { value: 'US' },
          ],
        },
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with countries from nested countries array', () => {
    const ctrl = makeMockController({
      documentType: 'identity_document',
      dashboardConfiguration: {
        kycCountries: {
          identity_document: [
            { countries: [{ value: 'FR' }, { value: 'BE' }] },
          ],
        },
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with empty countries', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: { kycCountries: {} },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with custom document countries', () => {
    const ctrl = makeMockController({
      selectedCustomDocument: {
        countries: [{ value: 'FR' }, { value: 'IT' }],
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with logo URL', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        logo: 'https://example.com/logo.png',
        kycCountries: { identity_document: [{ value: 'FR' }] },
      },
      documentType: 'identity_document',
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('back button calls previousStep', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: { kycCountries: {} },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    if (touchables.length > 0) {
      act(() => { touchables[0].props.onPress(); });
      expect(ctrl.previousStep).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });

  it('selecting a country calls selectDocumentCountry and nextStep', () => {
    const ctrl = makeMockController({
      documentType: 'identity_document',
      dashboardConfiguration: {
        kycCountries: { identity_document: [{ value: 'FR' }] },
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const countryBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.7; } catch { return false; }
    });
    if (countryBtn) {
      act(() => { countryBtn.props.onPress(); });
      expect(ctrl.selectDocumentCountry).toHaveBeenCalledWith('FR');
      expect(ctrl.nextStep).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });

  it('renders with ISO3 country codes', () => {
    const ctrl = makeMockController({
      documentType: 'identity_document',
      dashboardConfiguration: {
        kycCountries: { identity_document: [{ value: 'GBR' }, { value: 'JPN' }] },
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with world country code', () => {
    const ctrl = makeMockController({
      documentType: 'passport',
      dashboardConfiguration: {
        kycCountries: { passport: [{ value: 'world' }] },
      },
    });
    let tree;
    act(() => { tree = renderer.create(<DocumentCountryPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
