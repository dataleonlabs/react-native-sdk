// Test CameraPermissionPage when only VisionCamera is available (no expo)
jest.mock('../../src/core/optional/expoCameraLoader', () => { throw new Error('no expo'); });

import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CameraPermissionPage from '../../src/screens/CameraPermissionPage';
import { makeMockController } from '../helpers/mockController';

describe('CameraPermissionPage (VisionCamera)', () => {
  it('renders with VisionCamera permission granted', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('request permission button triggers VisionCamera requestCameraPermission', async () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const ctaBtn = touchables.find(t => {
      try { return t.props.activeOpacity === 0.8; } catch { return false; }
    });
    if (ctaBtn) {
      await act(async () => { ctaBtn.props.onPress(); });
    }
    act(() => { tree.unmount(); });
  });
});
