// Test CameraResolver when only VisionCamera is available (no expo-camera)
jest.mock('../../src/core/optional/expoCameraLoader', () => { throw new Error('no expo'); });

import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { resolveCamera } from '../../src/core/CameraResolver';

describe('CameraResolver (VisionCamera fallback)', () => {
  const VisionCameraWrapper = resolveCamera();

  it('returns VisionCameraWrapper when expo is unavailable', () => {
    expect(VisionCameraWrapper).not.toBeNull();
  });

  it('renders with back facing', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        React.createElement(VisionCameraWrapper, {
          style: { flex: 1 },
          facing: 'back',
          onCameraReady: jest.fn(),
        }),
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders with front facing', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        React.createElement(VisionCameraWrapper, {
          style: { flex: 1 },
          facing: 'front',
          onCameraReady: jest.fn(),
          mirror: true,
        }),
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('exposes takePictureAsync and takePhoto via ref', async () => {
    const ref = React.createRef();
    let tree;
    act(() => {
      tree = renderer.create(
        React.createElement(VisionCameraWrapper, {
          ref,
          style: { flex: 1 },
          facing: 'back',
          onCameraReady: jest.fn(),
        }),
      );
    });
    expect(ref.current).toBeDefined();
    expect(typeof ref.current.takePictureAsync).toBe('function');
    expect(typeof ref.current.takePhoto).toBe('function');

    // Test takePictureAsync (cameraRef.current is null in test environment)
    const result = await ref.current.takePictureAsync({});
    expect(result).toBeNull();

    act(() => { tree.unmount(); });
  });
});
