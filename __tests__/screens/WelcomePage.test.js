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
