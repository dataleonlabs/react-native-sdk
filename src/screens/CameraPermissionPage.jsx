import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconShield, IconCamera, IconInfoOutline, IconArrowRight } from '../components/Icons';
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
  const imageKey = (() => {
    const raw = controller.advancedDesignConfiguration?.cameraActivationImageKey;
    return typeof raw === 'string' ? raw.trim() : '';
  })();
  const isDirectImageUrl = /^https?:\/\//.test(imageKey);

  const [checking, setChecking] = useState(true);
  const [granted, setGranted] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  // Image d'activation : clé personnalisée (URL directe ou objet du bucket
  // client via une URL signée), sinon l'animation par défaut.
  const [cameraImageUri, setCameraImageUri] = useState(
    imageKey ? (isDirectImageUrl ? imageKey : null) : DEFAULT_CAMERA_GIF,
  );
  const [imageLoading, setImageLoading] = useState(imageKey.length > 0 && !isDirectImageUrl);
  const [imageFailed, setImageFailed] = useState(false);

  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const accentColor = parseColor(dash.buttonColor, '#111827');
  const buttonColor = parseColor(dash.buttonColor, '#222222');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const effectiveButtonColor = uniformColor ? accentColor : buttonColor;
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  useEffect(() => {
    if (!imageKey || isDirectImageUrl) return undefined;
    let cancelled = false;
    Promise.resolve()
      .then(() => controller.apiService.generateSignedGetUrl({
        objectName: imageKey,
        bucket: controller.config?.customerAssetsBucket ?? 'yap-assets-customer',
      }))
      .then((result) => {
        if (cancelled) return;
        const url = result?.signedUrl ?? result?.url;
        if (typeof url === 'string' && url) setCameraImageUri(url);
        setImageLoading(false);
      })
      .catch(() => {
        if (!cancelled) setImageLoading(false);
      });
    return () => { cancelled = true; };
  }, [imageKey, isDirectImageUrl, controller]);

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
    setErrorMessage(null);
    try {
      let ok;
      if (expoRequestPermission) {
        const result = await expoRequestPermission();
        ok = result?.granted === true;
      } else if (VisionCamera) {
        ok = (await VisionCamera.requestCameraPermission()) === 'granted';
      } else {
        ok = true;
      }
      setGranted(ok);
      setChecking(false);
      if (ok) {
        controller.nextStep();
      } else {
        // Refus (ponctuel ou définitif) : message et « Réessayer ».
        setErrorMessage(tr('cameraAccess.errors.denied'));
      }
    } catch {
      setChecking(false);
      setErrorMessage(tr('cameraAccess.errors.unknown'));
    }
  };

  const hasError = errorMessage != null;

  const fallbackImage = (
    <View style={styles.cameraFallback} testID="camera-image-fallback">
      <IconCamera size={48} color={uniformColor ? accentColor : '#374151'} />
    </View>
  );

  let image;
  if (imageLoading) {
    image = (
      <View style={styles.imageLoading}>
        <ActivityIndicator />
      </View>
    );
  } else if (cameraImageUri && !imageFailed) {
    image = (
      <Image
        source={{ uri: cameraImageUri }}
        style={styles.gif}
        resizeMode="contain"
        onError={() => setImageFailed(true)}
      />
    );
  } else {
    image = fallbackImage;
  }

  let ctaLabel = tr('cameraAccess.allowAccess');
  if (hasError) ctaLabel = tr('common.retry');
  else if (granted) ctaLabel = tr('cameraAccess.continue');

  return (
    <SafeAreaView style={styles.container}>
      <DataleonHeader controller={controller} onBack={() => controller.previousStep()} />

      <ScrollView style={styles.content} contentContainerStyle={{ flexGrow: 1 }}>
        <Text style={[styles.title, ff]}>{tr('cameraAccess.title')}</Text>
        <Text style={[styles.description, ff]}>{tr('cameraAccess.description')}</Text>

        <View style={styles.gifContainer}>{image}</View>
      </ScrollView>

      <View style={styles.bottom}>
        <View style={[styles.privacyBox, hasError ? styles.privacyBoxError : null]} testID="camera-privacy-box">
          {hasError
            ? <IconInfoOutline size={20} color="#DC2626" />
            : <IconShield size={20} color="#000000" />}
          <Text style={[styles.privacyText, hasError ? styles.privacyTextError : null, ff]}>
            {hasError ? errorMessage : tr('cameraAccess.privacy')}
          </Text>
        </View>

        {checking ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator />
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: effectiveButtonColor }]}
            onPress={granted && !hasError ? () => controller.nextStep() : requestPermission}
            activeOpacity={0.8}
            testID="camera-permission-cta"
          >
            <Text style={[styles.ctaText, { color: buttonTextColor }, ff]}>{ctaLabel}</Text>
            <IconArrowRight size={20} color={buttonTextColor} />
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  content: { flex: 1, paddingHorizontal: 24 },
  title: { fontSize: 22, fontWeight: '900', color: '#000000', lineHeight: 28.6, marginTop: 8 },
  description: { fontSize: 15, color: '#000000', lineHeight: 24, marginTop: 12 },
  gifContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 32, borderRadius: 12, overflow: 'hidden' },
  gif: { height: 210, width: 200 },
  imageLoading: { height: 210, alignItems: 'center', justifyContent: 'center' },
  cameraFallback: {
    width: 120, height: 200, borderRadius: 20, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center',
  },
  bottom: { padding: 24 },
  privacyBox: {
    flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 10,
    padding: 14, marginBottom: 14, alignItems: 'flex-start',
  },
  privacyBoxError: { backgroundColor: '#FEF2F2' },
  privacyText: { fontSize: 13, color: '#000000', lineHeight: 19.5, flex: 1, marginLeft: 10 },
  privacyTextError: { color: '#DC2626' },
  loadingContainer: { height: 52, alignItems: 'center', justifyContent: 'center' },
  ctaButton: {
    height: 52, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  ctaText: { fontSize: 16, fontWeight: '600', marginRight: 8 },
});

export default CameraPermissionPage;
