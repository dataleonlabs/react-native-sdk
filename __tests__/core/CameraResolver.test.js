import { resolveCamera } from '../../src/core/CameraResolver';

describe('resolveCamera', () => {
  it('returns a component (not null)', () => {
    const Camera = resolveCamera();
    expect(Camera).not.toBeNull();
  });

  it('returns the same component on repeated calls', () => {
    const Camera1 = resolveCamera();
    const Camera2 = resolveCamera();
    expect(Camera1).toBe(Camera2);
  });

  it('returned component is a valid React component', () => {
    const Camera = resolveCamera();
    // expo-camera CameraView is a forwardRef, which has $$typeof
    expect(Camera).toBeDefined();
    expect(typeof Camera === 'function' || typeof Camera === 'object').toBe(true);
  });
});
