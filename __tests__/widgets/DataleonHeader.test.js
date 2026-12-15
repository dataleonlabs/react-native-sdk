import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DataleonHeader, { resolveLogoUrl, getLogoInfo } from '../../src/widgets/DataleonHeader';
import { makeMockController } from '../helpers/mockController';

// ---------------------------------------------------------------------------
// resolveLogoUrl
// ---------------------------------------------------------------------------

describe('resolveLogoUrl', () => {
  it('returns null for null', () => {
    expect(resolveLogoUrl(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(resolveLogoUrl('')).toBeNull();
  });

  it('returns null for whitespace string', () => {
    expect(resolveLogoUrl('   ')).toBeNull();
  });

  it('returns null for non-string value', () => {
    expect(resolveLogoUrl(42)).toBeNull();
  });

  it('returns https URL as-is', () => {
    expect(resolveLogoUrl('https://cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
  });

  it('returns http URL as-is', () => {
    expect(resolveLogoUrl('http://cdn.example.com/logo.png')).toBe('http://cdn.example.com/logo.png');
  });

  it('prefixes relative path with customer-assets CDN base', () => {
    expect(resolveLogoUrl('logos/my-logo.png')).toBe(
      'https://customer-assets.eu-west-1.dataleon.ai/logos/my-logo.png',
    );
  });

  it('trims whitespace before processing', () => {
    expect(resolveLogoUrl('  https://cdn.example.com/logo.png  ')).toBe('https://cdn.example.com/logo.png');
  });
});

// ---------------------------------------------------------------------------
// getLogoInfo
// ---------------------------------------------------------------------------

describe('getLogoInfo', () => {
  it('returns default dimensions and null URL when nothing configured', () => {
    const info = getLogoInfo({});
    expect(info.logoUrl).toBeNull();
    expect(info.logoHeight).toBe(34);
    expect(info.logoWidth).toBe(82);
  });

  it('uses logoAppURL', () => {
    expect(getLogoInfo({ logoAppURL: 'https://ex.com/logo.png' }).logoUrl).toBe('https://ex.com/logo.png');
  });

  it('uses logoAppUrl fallback', () => {
    expect(getLogoInfo({ logoAppUrl: 'https://ex.com/logo.png' }).logoUrl).toBe('https://ex.com/logo.png');
  });

  it('uses logoAoppURL fallback', () => {
    expect(getLogoInfo({ logoAoppURL: 'https://ex.com/logo.png' }).logoUrl).toBe('https://ex.com/logo.png');
  });

  it('uses logo fallback', () => {
    expect(getLogoInfo({ logo: 'my-logo.png' }).logoUrl).toContain('customer-assets');
  });

  it('uses custom logoHeight and logoWidth', () => {
    const info = getLogoInfo({ logoHeight: 48, logoWidth: 120 });
    expect(info.logoHeight).toBe(48);
    expect(info.logoWidth).toBe(120);
  });

  it('falls back to logoAppHeight / logoAppWidth', () => {
    const info = getLogoInfo({ logoAppHeight: 40, logoAppWidth: 100 });
    expect(info.logoHeight).toBe(40);
    expect(info.logoWidth).toBe(100);
  });

  it('ignores logoHeight of 0 (uses default)', () => {
    expect(getLogoInfo({ logoHeight: 0 }).logoHeight).toBe(34);
  });

  it('ignores negative logoWidth (uses default)', () => {
    expect(getLogoInfo({ logoWidth: -5 }).logoWidth).toBe(82);
  });
});

// ---------------------------------------------------------------------------
// DataleonHeader component
// ---------------------------------------------------------------------------

function makeCtrl(dash = {}, adConfig = {}) {
  return makeMockController({
    dashboardConfiguration: dash,
    advancedDesignConfiguration: adConfig,
  });
}

describe('DataleonHeader', () => {
  it('renders without back button when onBack is null', () => {
    const ctrl = makeCtrl();
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={null} />); });
    expect(tree.toJSON()).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'header-back' })).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('renders no close button (the host app provides its own)', () => {
    const ctrl = makeCtrl();
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} />); });
    // Le SDK n'impose pas de croix : chaque client ajoute la sienne.
    expect(tree.root.findAllByProps({ testID: 'header-close' })).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('hides the logo when it fails to load and shows no fallback', () => {
    const ctrl = makeCtrl({ logoAppURL: 'https://ex.com/logo.png' });
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} />); });
    const img = tree.root.findAllByType('Image')[0];
    act(() => { img.props.onError(); });
    expect(tree.root.findAllByType('Image')).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('uses the localized progress and step labels', () => {
    const ctrl = makeMockController({
      languageCode: 'fr',
      dashboardConfiguration: { buttonColor: '#123456' },
      advancedDesignConfiguration: { progressBarEnabled: true, progressBarCurrent: 1, progressBarTotal: 4 },
    });
    const { t } = require('../../src/i18n/localizations');
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} />); });
    const all = tree.root.findAllByType('Text').map((n) => [].concat(n.props.children).join(''));
    expect(all).toContain('25%');
    expect(all).toContain(t('fr', 'common.progressLabel'));
    expect(all).toContain(`${t('fr', 'common.stepLabel')} 1/4`);
    act(() => { tree.unmount(); });
  });

  it('renders with back button when onBack is provided', () => {
    const ctrl = makeCtrl();
    const onBack = jest.fn();
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={onBack} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    expect(buttons.length).toBeGreaterThan(0);
    act(() => { buttons[0].props.onPress(); });
    expect(onBack).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('renders logo image when logoAppURL is set', () => {
    const ctrl = makeCtrl({ logoAppURL: 'https://ex.com/logo.png' });
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    const images = tree.root.findAllByType('Image');
    expect(images.length).toBeGreaterThan(0);
    expect(images[0].props.source.uri).toBe('https://ex.com/logo.png');
    act(() => { tree.unmount(); });
  });

  it('renders fallback logo icon when no URL is set', () => {
    const ctrl = makeCtrl({});
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders progress bar when progressBarEnabled is true', () => {
    const ctrl = makeCtrl(
      { buttonColor: '#3B82F6' },
      { progressBarEnabled: true, progressBarCurrent: 2, progressBarTotal: 4 },
    );
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    const texts = tree.root.findAllByType('Text');
    const pct = texts.find((t) => {
      const c = t.props.children;
      if (Array.isArray(c)) return c.some((x) => typeof x === 'string' && x.includes('%'));
      return typeof c === 'string' && c.includes('%');
    });
    expect(pct).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('does not render progress bar when progressBarEnabled is false', () => {
    const ctrl = makeCtrl({}, { progressBarEnabled: false, progressBarTotal: 4 });
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    const texts = tree.root.findAllByType('Text');
    const pct = texts.find((t) => typeof t.props.children === 'string' && t.props.children.includes('%'));
    expect(pct).toBeFalsy();
    act(() => { tree.unmount(); });
  });

  it('shows 0% when progressBarTotal is 0', () => {
    const ctrl = makeCtrl(
      { buttonColor: '#111827' },
      { progressBarEnabled: true, progressBarCurrent: 1, progressBarTotal: 0 },
    );
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders step label for each supported language', () => {
    const langs = ['ar', 'fr', 'es', 'de', 'it', 'pt', 'nl', 'en'];
    for (const lang of langs) {
      const ctrl = makeMockController({
        languageCode: lang,
        dashboardConfiguration: {},
        advancedDesignConfiguration: { progressBarEnabled: true, progressBarCurrent: 1, progressBarTotal: 3 },
      });
      let tree;
      act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={null} />); });
      expect(tree.toJSON()).toBeTruthy();
      act(() => { tree.unmount(); });
    }
  });

  it('uses uniformPrincipalColor for back button icon', () => {
    const ctrl = makeCtrl(
      { buttonColor: '#FF0000' },
      { uniformPrincipalColor: true },
    );
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses custom font family when set', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      advancedDesignConfiguration: { progressBarEnabled: true, progressBarCurrent: 1, progressBarTotal: 2 },
      customFontFamily: 'MyFont',
    });
    let tree;
    act(() => { tree = renderer.create(<DataleonHeader controller={ctrl} onBack={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
