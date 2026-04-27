const React = require('react');

const Camera = React.forwardRef((props, ref) => React.createElement('Camera', { ...props, ref }));
Camera.getCameraPermissionStatus = jest.fn(() => 'granted');
Camera.requestCameraPermission = jest.fn(async () => 'granted');

const useCameraDevice = jest.fn((type) => ({
  id: `mock-${type}`,
  position: type,
  formats: [
    { photoWidth: 1280, photoHeight: 960 },
    { photoWidth: 1920, photoHeight: 1080 },
  ],
}));

module.exports = { Camera, useCameraDevice };
