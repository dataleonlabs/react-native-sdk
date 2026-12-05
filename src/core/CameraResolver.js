/**
 * Resolves the best available camera component automatically.
 *
 * Priority:
 *   1. expo-camera (CameraView) — if the host app has it installed (Expo projects)
 *   2. react-native-vision-camera — bundled with the SDK (bare RN projects)
 *
 * Both imports are lazy (try/catch) so Metro doesn't force-bundle a native
 * module that isn't available in the current runtime (e.g. Expo Go).
 */
import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';

// ---- 1. Try expo-camera (available in Expo projects) ----
// Use dynamic expressions so Metro's static analysis doesn't create dependency entries
let ExpoCameraView = null;
try {
  ExpoCameraView = require('./optional/expoCameraLoader').CameraView;
} catch {}

// ---- 2. Try react-native-vision-camera (bare RN / dev builds) ----
let VisionCameraModule = null;
try {
  VisionCameraModule = require('./optional/visionCameraLoader');
} catch {}

// Build the wrapper only if vision-camera is available
let VisionCameraWrapper = null;
if (VisionCameraModule) {
  const { Camera, useCameraDevice } = VisionCameraModule;

  VisionCameraWrapper = forwardRef(({ style, facing, onCameraReady, mirror, ...rest }, ref) => {
    const cameraRef = useRef(null);
    const type = facing === 'front' ? 'front' : 'back';
    const device = useCameraDevice(type);

    // Pick a camera format whose longest photo side is closest to 1280
    const format = useMemo(() => {
      if (!device) return undefined;
      const maxDim = 1280;
      const fmts = [...device.formats];
      fmts.sort((a, b) => {
        const maxA = Math.max(a.photoWidth, a.photoHeight);
        const maxB = Math.max(b.photoWidth, b.photoHeight);
        // Prefer formats <= maxDim over those that exceed it
        if (maxA <= maxDim && maxB > maxDim) return -1;
        if (maxA > maxDim && maxB <= maxDim) return 1;
        return Math.abs(maxA - maxDim) - Math.abs(maxB - maxDim);
      });
      return fmts[0];
    }, [device]);

    useImperativeHandle(ref, () => ({
      // Image du flux vidéo, sans son d'obturateur (contrairement à takePhoto
      // sur iOS) : c'est ce qu'utilise la capture temps réel. iOS lit la
      // dernière image du flux vidéo (d'où `video` activé ci-dessous) ; Android
      // copie la vue d'aperçu.
      takeSnapshot: async (opts) => {
        if (!cameraRef.current) return null;
        const snapshot = await cameraRef.current.takeSnapshot({
          quality: opts?.quality ?? 85,
        });
        return {
          uri: snapshot.path.startsWith('file://') ? snapshot.path : `file://${snapshot.path}`,
          width: snapshot.width,
          height: snapshot.height,
        };
      },
      takePictureAsync: async (opts) => {
        if (!cameraRef.current) return null;
        const photo = await cameraRef.current.takePhoto({
          qualityPrioritization: 'balanced',
          enableShutterSound: false,
          enableMirroring: opts?.mirror ?? false,
        });
        return {
          uri: photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`,
          width: photo.width,
          height: photo.height,
        };
      },
      takePhoto: async (opts) => {
        if (!cameraRef.current) return null;
        const photo = await cameraRef.current.takePhoto({
          qualityPrioritization: 'balanced',
          enableShutterSound: false,
          enableMirroring: opts?.mirror ?? false,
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
        format={format}
        isActive={true}
        photo={true}
        video={true}
        onInitialized={() => onCameraReady?.()}
      />
    );
  });

  VisionCameraWrapper.displayName = 'VisionCameraWrapper';
}

// ---- Public resolver ----
export function resolveCamera() {
  if (ExpoCameraView) return ExpoCameraView;
  if (VisionCameraWrapper) return VisionCameraWrapper;
  return null;
}
