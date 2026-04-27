// Isolated loader for expo-camera — if this file fails to resolve at runtime,
// the try/catch in the consumer silently swallows the error.
export const CameraView = require('expo-camera').CameraView;
export const useCameraPermissions = require('expo-camera').useCameraPermissions;
