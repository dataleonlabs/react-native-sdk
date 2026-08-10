import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconShield } from '../components/Icons';
import DataleonHeader from '../widgets/DataleonHeader';

// Try expo-camera first (Expo projects), fall back to vision-camera
// Use isolated loader files so Metro can statically analyze them
let useCameraPermissions = null;
try {
  useCameraPermissions = require('../core/optional/expoCameraLoader').useCameraPermissions;
} catch {}

let VisionCamera = null;
try {
  VisionCamera = require('../core/optional/visionCameraLoader').Camera;
} catch {}

const DEFAULT_CAMERA_GIF = 'https://customer-assets.eu-west-1.dataleon.ai/AnimationKYC/GIF/Bleu%20Claire/Activer%20la%20cam.gif';

const CameraPermissionPage = ({ controller }) => {
  const [checking, setChecking] = useState(true);
  const [granted, setGranted] = useState(false);
  const [cameraImageUri, setCameraImageUri] = useState(DEFAULT_CAMERA_GIF);

  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const buttonColor = parseColor(dash.buttonColor, '#222222');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  useEffect(() => {
    const imageKey = controller.advancedDesignConfiguration?.cameraActivationImageKey;
    if (!imageKey || typeof imageKey !== 'string' || imageKey.trim().length === 0) return;
    controller.apiService.generateSignedGetUrl({ objectName: imageKey.trim(), bucket: 'yap-assets-customer' })
      .then((result) => {
        const url = result?.signedUrl ?? result?.url;
        if (url) setCameraImageUri(url);
      })
      .catch(() => {});
  }, []);

  // Use expo-camera hook if available
  const expoHook = useCameraPermissions ? useCameraPermissions() : null;
  const expoPermission = expoHook?.[0];
  const expoRequestPermission = expoHook?.[1];

  useEffect(() => {
    if (expoPermission !== undefined) {
      setGranted(expoPermission?.granted ?? false);
      setChecking(false);
    } else if (VisionCamera) {
      const status = VisionCamera.getCameraPermissionStatus();
      setGranted(status === 'granted');
      setChecking(false);
    } else {
      setChecking(false);
    }
  }, [expoPermission]);

  const requestPermission = async () => {
    setChecking(true);
    if (expoRequestPermission) {
      const result = await expoRequestPermission();
      setGranted(result.granted);
      setChecking(false);
      if (result.granted) controller.nextStep();
    } else if (VisionCamera) {
      const status = await VisionCamera.requestCameraPermission();
      const ok = status === 'granted';
      setGranted(ok);
      setChecking(false);
      if (ok) controller.nextStep();
    } else {
      setChecking(false);
      controller.nextStep();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <DataleonHeader controller={controller} onBack={() => controller.previousStep()} />

      <View style={styles.content}>
        <Text style={[styles.title, ff]}>{tr('cameraAccess.title')}</Text>
        <Text style={[styles.description, ff]}>{tr('cameraAccess.description')}</Text>

        <View style={styles.gifContainer}>
          <Image
            source={{ uri: cameraImageUri }}
            style={styles.gif}
            resizeMode="contain"
          />
        </View>
      </View>

      <View style={styles.bottom}>
        <View style={styles.privacyBox}>
          <IconShield size={22} color="#555454" />
          <Text style={[styles.privacyText, ff]}>{tr('cameraAccess.privacy')}</Text>
        </View>

        {checking ? (
          <View style={styles.loadingContainer}>
            <Text style={{ color: '#9CA3AF' }}>...</Text>
          </View>
        ) : granted ? (
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: buttonColor }]}
            onPress={() => controller.nextStep()}
            activeOpacity={0.8}
          >
            <Text style={[styles.ctaText, { color: buttonTextColor }, ff]}>
              {tr('cameraAccess.continue')}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: buttonColor }]}
            onPress={requestPermission}
            activeOpacity={0.8}
          >
            <Text style={[styles.ctaText, { color: buttonTextColor }, ff]}>
              {tr('cameraAccess.allowAccess')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  content: { flex: 1, paddingHorizontal: 24 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827', lineHeight: 31, marginTop: 8, letterSpacing: -0.3 },
  description: { fontSize: 15, color: '#374151', lineHeight: 24, marginTop: 16 },
  gifContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gif: { height: 210, width: 200 },
  bottom: { paddingHorizontal: 24, paddingBottom: 24 },
  privacyBox: {
    flexDirection: 'row', backgroundColor: '#f3f4f6', borderRadius: 14,
    padding: 16, marginBottom: 16, alignItems: 'center',
  },
  privacyText: { fontSize: 13, color: '#000000', lineHeight: 19, flex: 1, marginLeft: 12 },
  loadingContainer: { height: 54, alignItems: 'center', justifyContent: 'center' },
  ctaButton: {
    height: 54, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  ctaText: { fontSize: 16, fontWeight: '600' },
});

export default CameraPermissionPage;
