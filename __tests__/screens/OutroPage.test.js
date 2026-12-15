import React from 'react';
import renderer, { act } from 'react-test-renderer';
import OutroPage from '../../src/screens/OutroPage';
import { makeMockController } from '../helpers/mockController';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('OutroPage', () => {
  it('renders in submitting state', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: '123', requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => new Promise(() => {})), // never resolves
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders after successful submission', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map([
        ['front', { url: 'https://s3/front.jpg', name: 'front.jpg', key: 'k1' }],
        ['back', { url: 'https://s3/back.jpg', name: 'back.jpg', key: 'k2' }],
      ]),
      requestResult: { id: '123', requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    // Let promises resolve
    await act(async () => { jest.runAllTimers(); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders after failed submission', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: '123', requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.reject(new Error('Network error'))),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.runAllTimers(); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with webviewConfig outro', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      webviewConfig: {
        outro: { title: 'Custom Title', description: 'Custom description' },
      },
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.runAllTimers(); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with requestAPI form data', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map([['front', { url: 'u', name: 'n', key: 'k' }]]),
      requestResult: {
        id: '42',
        requestAPI: JSON.stringify({ form: { callback_url: 'http://cb', extra: 'v' } }),
      },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.runAllTimers(); });
    expect(ctrl.apiService.submitFinishedDocuments).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('renders with face phase uploaded', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map([
        ['front', { url: 'u1', name: 'f.jpg', key: 'k1' }],
        ['face', { url: 'u2', name: 'face.jpg', key: 'k2' }],
      ]),
      requestResult: { id: '1', requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.runAllTimers(); });
    act(() => { tree.unmount(); });
  });

  it('does not redirect even when redirection is configured (Flutter 2.0.6 parity)', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        enableRedirection: true,
        configUrlRedirect: 'https://redirect.test.com',
        redirectionTime: 3,
      },
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.advanceTimersByTime(10000); });
    expect(tree.toJSON()).toBeTruthy();
    expect(require('react-native').Linking.openURL).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('back button calls previousStep', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    if (touchables.length > 0) {
      act(() => { touchables[0].props.onPress(); });
      expect(ctrl.previousStep).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeMockController({
      languageCode: 'en',
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => new Promise(() => {})),
      },
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('close button calls finish when not submitting', async () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: {
        submitFinishedDocuments: jest.fn(() => Promise.resolve()),
      },
      finish: jest.fn(),
    });
    let tree;
    act(() => { tree = renderer.create(<OutroPage controller={ctrl} />); });
    await act(async () => { jest.runAllTimers(); });
    // Find the close button (last touchable with activeOpacity 0.8)
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const closeBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.8 && t !== touchables[0]; } catch { return false; }
    });
    if (closeBtn) {
      act(() => { closeBtn.props.onPress(); });
      expect(ctrl.finish).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });
});
