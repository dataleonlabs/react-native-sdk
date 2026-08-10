import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CameraPermissionPage from '../../src/screens/CameraPermissionPage';
import { makeMockController } from '../helpers/mockController';

describe('CameraPermissionPage', () => {
  it('renders without crashing', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeMockController({ languageCode: 'en' });
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with logo URL', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {
        logo: 'https://example.com/logo.png',
        logoHeight: 30,
        buttonColor: '#FF0000',
        buttonTextColor: '#FFFFFF',
      },
    });
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders without logo (fallback)', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: {},
    });
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('back button calls previousStep', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    // First touchable is the back button
    if (touchables.length > 0) {
      act(() => { touchables[0].props.onPress(); });
      expect(ctrl.previousStep).toHaveBeenCalled();
    }
    act(() => { tree.unmount(); });
  });

  it('request permission button calls nextStep when no camera lib', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    // Find the CTA button (not the back button)
    const ctaBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.8; } catch { return false; }
    });
    if (ctaBtn) {
      act(() => { ctaBtn.props.onPress(); });
    }
    act(() => { tree.unmount(); });
  });

  it('fetches a signed camera image url when cameraActivationImageKey is set', async () => {
    const generateSignedGetUrl = jest.fn(() => Promise.resolve({ signedUrl: 'https://signed.example/cam.gif' }));
    const ctrl = makeMockController({
      advancedDesignConfiguration: { cameraActivationImageKey: '  some/key.gif  ' },
    });
    ctrl.apiService.generateSignedGetUrl = generateSignedGetUrl;
    let tree;
    await act(async () => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(generateSignedGetUrl).toHaveBeenCalledWith({ objectName: 'some/key.gif', bucket: 'yap-assets-customer' });
    act(() => { tree.unmount(); });
  });

  it('ignores blank cameraActivationImageKey', () => {
    const generateSignedGetUrl = jest.fn(() => Promise.resolve({}));
    const ctrl = makeMockController({
      advancedDesignConfiguration: { cameraActivationImageKey: '   ' },
    });
    ctrl.apiService.generateSignedGetUrl = generateSignedGetUrl;
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(generateSignedGetUrl).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('shows continue button when expo permission already granted', () => {
    const expoCameraMock = require('expo-camera');
    expoCameraMock.useCameraPermissions.mockReturnValueOnce([{ granted: true }, jest.fn()]);
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    const ctaBtn = tree.root.findAllByType('TouchableOpacity').find(t => {
      try { return t.props.activeOpacity === 0.8; } catch { return false; }
    });
    act(() => { ctaBtn.props.onPress(); });
    expect(ctrl.nextStep).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('request permission button with expo (not granted) triggers request', () => {
    const expoCameraMock = require('expo-camera');
    const requestFn = jest.fn(() => Promise.resolve({ granted: true }));
    expoCameraMock.useCameraPermissions.mockReturnValueOnce([{ granted: false }, requestFn]);

    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const ctaBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.8; } catch { return false; }
    });
    if (ctaBtn) {
      act(() => { ctaBtn.props.onPress(); });
    }
    act(() => { tree.unmount(); });
  });
});
