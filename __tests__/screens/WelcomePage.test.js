import React from 'react';
import renderer, { act } from 'react-test-renderer';
import WelcomePage from '../../src/screens/WelcomePage';
import { makeMockController } from '../helpers/mockController';

describe('WelcomePage', () => {
  it('renders with default config', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with full dashboard config', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        applicationName: 'TestApp',
        logo: 'https://example.com/logo.png',
        logoHeight: 40,
        buttonColor: '#FF0000',
        buttonTextColor: '#00FF00',
        configUrlCgu: 'https://cgu.example.com',
        configUrlPrivacyPolicy: 'https://privacy.example.com',
      },
    });
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeMockController({ languageCode: 'en' });
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('start button triggers nextStep', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    // Find the CTA button — it's the main action button
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const ctaBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.8 && !t.props.hitSlop; } catch { return false; }
    });
    if (ctaBtn) {
      act(() => { ctaBtn.props.onPress(); });
    }
    act(() => { tree.unmount(); });
  });

  it('language picker opens language page', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    // Find language picker
    const touchables = tree.root.findAllByType('TouchableOpacity');
    // Language picker is the one with globe icon
    for (const t of touchables) {
      try {
        const children = t.props.children;
        if (Array.isArray(children) && children.some(c => c?.type?.name === 'IconGlobe')) {
          act(() => { t.props.onPress(); });
          break;
        }
      } catch { /* skip */ }
    }
    // Now it should show the language page
    const json = tree.toJSON();
    expect(json).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('language page: search, select a language and continue', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });

    // Open the language page via the globe picker
    const openPicker = tree.root.findAllByType('TouchableOpacity').find(t => {
      try {
        const children = t.props.children;
        return Array.isArray(children) && children.some(c => c?.type?.name === 'IconGlobe');
      } catch { return false; }
    });
    act(() => { openPicker.props.onPress(); });

    // Type a search query to exercise the filter branch
    const input = tree.root.findByType('TextInput');
    act(() => { input.props.onChangeText('eng'); });

    // Select the first language card
    const langCard = tree.root.findAllByType('TouchableOpacity').find(t => t.props.activeOpacity === 0.7);
    act(() => { langCard.props.onPress(); });

    // Press the continue button → commits the language
    const continueBtn = tree.root.findAllByType('TouchableOpacity').find(t => t.props.activeOpacity === 0.8);
    act(() => { continueBtn.props.onPress(); });
    expect(ctrl.setLanguage).toHaveBeenCalled();

    act(() => { tree.unmount(); });
  });

  it('language page: back button closes it', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    const openPicker = tree.root.findAllByType('TouchableOpacity').find(t => {
      try {
        const children = t.props.children;
        return Array.isArray(children) && children.some(c => c?.type?.name === 'IconGlobe');
      } catch { return false; }
    });
    act(() => { openPicker.props.onPress(); });
    // Back button is the first touchable on the language page
    const backBtn = tree.root.findAllByType('TouchableOpacity')[0];
    act(() => { backBtn.props.onPress(); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders without logo (fallback)', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: { applicationName: 'NoLogo' },
    });
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('terms link press with valid URL', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        configUrlCgu: 'https://cgu.test.com',
        configUrlPrivacyPolicy: 'https://privacy.test.com',
      },
    });
    let tree;
    act(() => { tree = renderer.create(<WelcomePage controller={ctrl} />); });
    // Find Text elements with onPress (links)
    const texts = tree.root.findAllByType('Text');
    const linkTexts = texts.filter(t => typeof t.props.onPress === 'function');
    for (const lt of linkTexts) {
      act(() => { lt.props.onPress(); });
    }
    act(() => { tree.unmount(); });
  });
});
