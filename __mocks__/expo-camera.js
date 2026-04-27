const React = require('react');

const CameraView = React.forwardRef((props, ref) => React.createElement('CameraView', { ...props, ref }));
const useCameraPermissions = jest.fn(() => [{ granted: true }, jest.fn()]);

module.exports = { CameraView, useCameraPermissions };
