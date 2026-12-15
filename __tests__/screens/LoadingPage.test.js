import React from 'react';
import renderer, { act } from 'react-test-renderer';
import LoadingPage from '../../src/screens/LoadingPage';
import { makeMockController } from '../helpers/mockController';

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

function render(ctrl) {
  let tree;
  act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
  return tree;
}

function texts(tree) {
  return tree.root.findAll((n) => n.type === 'Text')
    .map((n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join(''));
}

describe('LoadingPage', () => {
  it('phase 1: spinner only until the chart resolves', () => {
    const tree = render(makeMockController({ isChartResolved: false, progress: 50 }));
    expect(tree.root.findAllByProps({ testID: 'loading-spinner' }).length).toBeGreaterThan(0);
    expect(tree.root.findAllByProps({ testID: 'loading-bar-fill' })).toHaveLength(0);
    expect(texts(tree).join(' ')).not.toContain('Dataleon');
    act(() => { tree.unmount(); });
  });

  it('phase 2: bar filled with the principal color and "message · pct %"', () => {
    const ctrl = makeMockController({
      progress: 100, brandingPrincipalColor: '#FF0000', loadingMessageKey: 'ready',
    });
    const tree = render(ctrl);
    act(() => { jest.advanceTimersByTime(5000); });
    const fill = tree.root.findByProps({ testID: 'loading-bar-fill' });
    expect(fill.props.style[1]).toEqual({ width: '100%', backgroundColor: '#FF0000' });
    expect(texts(tree)).toContain('Presque prêt… · 100 %');
    act(() => { tree.unmount(); });
  });

  it('shows only the percentage without a message key', () => {
    const tree = render(makeMockController({ progress: 0 }));
    expect(texts(tree)).toContain('0 %');
    act(() => { tree.unmount(); });
  });

  it('translates the message in the current language', () => {
    const tree = render(makeMockController({ languageCode: 'en', loadingMessageKey: 'content' }));
    expect(texts(tree)).toContain('Loading configuration… · 0 %');
    act(() => { tree.unmount(); });
  });

  it('falls back to a neutral grey bar', () => {
    const tree = render(makeMockController({ progress: 0 }));
    const fill = tree.root.findByProps({ testID: 'loading-bar-fill' });
    expect(fill.props.style[1].backgroundColor).toBe('#6A7282');
    act(() => { tree.unmount(); });
  });

  it('shows the logo, then the app name if the logo fails', () => {
    const tree = render(makeMockController({
      brandingLogoUrl: 'https://cdn.example.com/logo.png', brandingAppName: 'Acme',
    }));
    const logo = tree.root.findByProps({ testID: 'loading-logo' });
    expect(logo.props.source).toEqual({ uri: 'https://cdn.example.com/logo.png' });
    expect(texts(tree)).not.toContain('Acme');
    act(() => { logo.props.onError(); });
    expect(tree.root.findAllByProps({ testID: 'loading-logo' })).toHaveLength(0);
    expect(texts(tree)).toContain('Acme');
    act(() => { tree.unmount(); });
  });

  it('shows the Dataleon disclaimer once the workspace resolves', () => {
    const tree = render(makeMockController());
    expect(texts(tree).join(' ')).toContain('plateforme certifiée et sécurisée');
    act(() => { tree.unmount(); });
  });

  it('withholds the disclaimer before the workspace resolves', () => {
    const tree = render(makeMockController({ isWorkspaceResolved: false }));
    expect(texts(tree).join(' ')).not.toContain('plateforme certifiée');
    act(() => { tree.unmount(); });
  });

  it('hides the disclaimer in white-label mode', () => {
    const tree = render(makeMockController({ hideDataleonBranding: true }));
    expect(texts(tree).join(' ')).not.toContain('plateforme certifiée');
    act(() => { tree.unmount(); });
  });

  it('eases the bar towards the target progress', () => {
    const ctrl = makeMockController({ progress: 50 });
    const tree = render(ctrl);
    act(() => { jest.advanceTimersByTime(160); });
    const width = parseFloat(tree.root.findByProps({ testID: 'loading-bar-fill' }).props.style[1].width);
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThan(50);
    act(() => { tree.unmount(); });
  });

  it('applies the custom font family', () => {
    const tree = render(makeMockController({ customFontFamily: 'Roboto' }));
    const status = tree.root.findAll((n) => n.type === 'Text')[0];
    expect(status.props.style).toContainEqual({ fontFamily: 'Roboto' });
    act(() => { tree.unmount(); });
  });
});
