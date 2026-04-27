/**
 * CameraWrapper — adapts react-native-vision-camera to the expo-camera-like API
 * expected by the Dataleon SDK (CameraCapturePage).
 *
 * Props forwarded from the SDK:
 *   - style, facing ('front' | 'back'), onCameraReady
 *
 * Exposes via ref:
 *   - takePictureAsync(options) → { uri, width, height }
 */
import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Camera, useCameraDevice } from 'react-native-vision-camera';

const CameraWrapper = forwardRef(({ style, facing, onCameraReady, ...rest }, ref) => {
  const cameraRef = useRef(null);
  const type = facing === 'front' ? 'front' : 'back';
  const device = useCameraDevice(type);

  useImperativeHandle(ref, () => ({
    // The SDK calls takePictureAsync OR takePhoto — we expose both
    takePictureAsync: async (_options) => {
      if (!cameraRef.current) return null;
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'speed',
        enableShutterSound: false,
      });
      return {
        uri: photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`,
        width: photo.width,
        height: photo.height,
      };
    },
    takePhoto: async (_options) => {
      if (!cameraRef.current) return null;
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'speed',
        enableShutterSound: false,
      });
      return {
        uri: photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`,
        width: photo.width,
        height: photo.height,
      };
    },
  }));

  if (!device) return null;

  return (
    <Camera
      ref={cameraRef}
      style={style}
      device={device}
      isActive={true}
      photo={true}
      onInitialized={() => onCameraReady?.()}
    />
  );
});

CameraWrapper.displayName = 'CameraWrapper';
export default CameraWrapper;
