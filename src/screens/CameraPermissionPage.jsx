import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconBack, IconShield, IconZap } from '../components/Icons';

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

const CameraPermissionPage = ({ controller }) => {
  const [checking, setChecking] = useState(true);
  const [granted, setGranted] = useState(false);

  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const logoUrl = dash.logo ?? dash.logoURLApp;
  const logoHeight = dash.logoHeight ?? 24;
  const buttonColor = parseColor(dash.buttonColor, '#222222');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');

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
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => controller.previousStep()}>
          <IconBack size={20} color="#111827" />
        </TouchableOpacity>
        <View style={{ width: 8 }} />
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            style={{ height: logoHeight, width: logoHeight * 3 }}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.logoFallback}>
            <IconZap size={16} color="#FFF" />
          </View>
        )}
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>{tr('cameraAccess.title')}</Text>
        <Text style={styles.description}>{tr('cameraAccess.description')}</Text>

        <View style={styles.gifContainer}>
          <Image
            source={{
              uri: 'https://customer-assets.eu-west-1.dataleon.ai/AnimationKYC/GIF/Bleu%20Claire/Activer%20la%20cam.gif',
            }}
            style={styles.gif}
            resizeMode="contain"
          />
        </View>
      </View>

      <View style={styles.bottom}>
        <View style={styles.privacyBox}>
          <IconShield size={22} color="#555454" />
          <Text style={styles.privacyText}>{tr('cameraAccess.privacy')}</Text>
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
            <Text style={[styles.ctaText, { color: buttonTextColor }]}>
              {tr('cameraAccess.continue')}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: buttonColor }]}
            onPress={requestPermission}
            activeOpacity={0.8}
          >
            <Text style={[styles.ctaText, { color: buttonTextColor }]}>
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
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center',
  },
  logoFallback: {
    width: 36, height: 36, backgroundColor: '#111827', borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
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
    height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  ctaText: { fontSize: 16, fontWeight: '600' },
});

export default CameraPermissionPage;
