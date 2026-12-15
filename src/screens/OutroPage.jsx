import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform, Animated, Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconCheck } from '../components/Icons';
import DataleonHeader from '../widgets/DataleonHeader';

function docNameForPhase(phase) {
  switch (phase) {
    case 'front': return 'recto';
    case 'back': return 'verso';
    case 'face': return 'face';
    default: return phase;
  }
}

// Barre de progression indéterminée (équivalent LinearProgressIndicator).
function IndeterminateBar({ color, trackColor }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1, duration: 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const left = anim.interpolate({ inputRange: [0, 1], outputRange: ['-40%', '100%'] });
  return (
    <View style={[styles.progressTrack, { backgroundColor: trackColor }]} testID="outro-progress">
      <Animated.View style={[styles.progressFill, { left, width: '40%', backgroundColor: color }]} />
    </View>
  );
}

const OutroPage = ({ controller }) => {
  const [submitting, setSubmitting] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const mountedRef = useRef(true);

  const ctrl = controller;
  const lang = ctrl.languageCode;
  const tr = (key, params) => t(lang, key, undefined, params);
  const dash = ctrl.dashboardConfiguration;
  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');

  const adConfig = ctrl.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const ff = ctrl.customFontFamily ? { fontFamily: ctrl.customFontFamily } : null;
  const hasChained = ctrl.hasCompletedChainedCustomDocuments === true;

  const wcStr = (key) => {
    const val = ctrl.webviewConfig[key];
    return typeof val === 'string' ? val.trim() : '';
  };

  const outroTitle = (() => {
    if (hasChained) {
      if (wcStr('chainedDocument_outro_title')) return wcStr('chainedDocument_outro_title');
      if (wcStr('outro_title')) return wcStr('outro_title');
      return tr('outroStep.title') || 'Merci !';
    }
    const wc = ctrl.webviewConfig;
    const outro = wc.outro;
    if (outro && typeof outro === 'object') {
      const title = outro.title;
      if (typeof title === 'string' && title.trim().length > 0) return title.trim();
    }
    if (wcStr('outro_title')) return wcStr('outro_title');
    return tr('outroStep.title') || 'Merci !';
  })();

  const outroDescription = (() => {
    if (hasChained) {
      if (wcStr('chainedDocument_outro_description')) return wcStr('chainedDocument_outro_description');
      if (wcStr('outro_description')) return wcStr('outro_description');
      return tr('outroStep.description');
    }
    if (wcStr('outro_description')) return wcStr('outro_description');
    const wc = ctrl.webviewConfig;
    const outro = wc.outro;
    if (outro && typeof outro === 'object') {
      const desc = outro.description;
      if (typeof desc === 'string' && desc.trim().length > 0) return desc.trim();
    }
    return tr('outroStep.description');
  })();

  const buildFinalPayload = useCallback(() => {
    const request = ctrl.requestResult;
    const urls = [];
    const names = [];
    const forceTotalDocument = [];

    const filesByDocument = ctrl.uploadedFilesByDocument;
    if (filesByDocument instanceof Map && filesByDocument.size > 0) {
      for (const documentFiles of filesByDocument.values()) {
        for (const phase of ['front', 'back', 'face']) {
          const file = documentFiles.get?.(phase) ?? documentFiles[phase];
          if (!file) continue;
          const originalName = file.name ?? '';
          const url = file.url ?? '';
          const documentName = docNameForPhase(phase);
          urls.push(`${url}?filename=${originalName}`);
          names.push(documentName);
          forceTotalDocument.push(documentName);
        }
      }
    } else {
      for (const phase of ['front', 'back', 'face']) {
        const file = ctrl.uploadedFiles.get(phase);
        if (!file) continue;
        const originalName = file.name ?? '';
        const url = file.url ?? '';
        const documentName = docNameForPhase(phase);
        urls.push(`${url}?filename=${originalName}`);
        names.push(documentName);
        forceTotalDocument.push(documentName);
      }
    }

    const payload = {
      url: urls,
      names,
      force_total_document: forceTotalDocument,
      request_type: 'webview',
    };

    const requestId = request.id;
    if (requestId != null) {
      payload.task_id = `${requestId}`;
      payload.request_follow_id = `${requestId}`;
    }

    const requestApiRaw = request.requestAPI;
    if (typeof requestApiRaw === 'string' && requestApiRaw.length > 0) {
      try {
        const decoded = JSON.parse(requestApiRaw);
        const form = decoded?.form;
        if (form && typeof form === 'object') {
          Object.entries(form).forEach(([key, value]) => {
            if (key === 'callback_url') {
              payload.callback_url_rt = value;
            } else {
              payload[key] = value;
            }
          });
        }
      } catch {
        // ignore malformed requestAPI
      }
    }

    delete payload.callback_url;
    return payload;
  }, [ctrl]);

  const submitFinalDocuments = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const payload = buildFinalPayload();
      await ctrl.apiService.submitFinishedDocuments(payload);
      if (!mountedRef.current) return;
      setSubmitting(false);
    } catch (e) {
      if (!mountedRef.current) return;
      setSubmitting(false);
      setErrorMessage(e?.message ?? String(e));
    }
  }, [ctrl, buildFinalPayload]);

  // Comme Flutter (2.0.6) : plus de redirection automatique en fin de
  // parcours — l'application hôte reprend la main via finish()/onResult.
  useEffect(() => {
    mountedRef.current = true;
    submitFinalDocuments();
    return () => { mountedRef.current = false; };
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      {/* En-tête hors du padding de la page : flèche et logo alignés comme
          sur les autres pages (le padding de la page s'ajoutait au sien). */}
      <DataleonHeader controller={ctrl} onBack={() => ctrl.previousStep()} />

      <View style={styles.content}>
      <View style={{ flex: 1 }} />

      <View style={[styles.iconCircle, uniformColor && { backgroundColor: buttonColor + '1F' }]}>
        <View style={[styles.checkRing, { borderColor: uniformColor ? buttonColor : '#059669' }]}>
          <IconCheck size={24} color={uniformColor ? buttonColor : '#059669'} />
        </View>
      </View>
      <View style={{ height: 28 }} />
      <Text style={[styles.title, ff]}>{outroTitle}</Text>
      <View style={{ height: 14 }} />
      <Text style={[styles.description, ff]}>
        {submitting ? tr('outroStep.submitting') : outroDescription}
      </Text>
      <View style={{ height: 24 }} />

      {submitting && (
        <IndeterminateBar
          color={uniformColor ? buttonColor : '#3B82F6'}
          trackColor={uniformColor ? `${buttonColor}33` : '#E5E7EB'}
        />
      )}

      {!submitting && errorMessage ? (
        <Text style={[styles.errorText, ff]}>{errorMessage}</Text>
      ) : null}

      <View style={{ flex: 1 }} />

      {errorMessage && !submitting ? (
        <TouchableOpacity
          style={styles.retryButton}
          onPress={submitFinalDocuments}
          activeOpacity={0.8}
          testID="outro-retry"
        >
          <Text style={[styles.retryButtonText, ff]}>{tr('outroStep.retry')}</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[styles.closeButton, { backgroundColor: buttonColor, opacity: submitting ? 0.5 : 1 }]}
        onPress={() => { if (!submitting) ctrl.finish(); }}
        disabled={submitting}
        activeOpacity={0.8}
        testID="outro-close"
      >
        <Text style={[styles.closeButtonText, { color: buttonTextColor }, ff]}>
          {tr('outroStep.close')}
        </Text>
      </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  content: { flex: 1, paddingHorizontal: 24 },
  iconCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#ECFDF5',
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center',
  },
  title: {
    fontSize: 26, fontWeight: '900', color: '#111827', textAlign: 'center', lineHeight: 31.2,
  },
  description: { fontSize: 15, color: '#6B7280', textAlign: 'center', lineHeight: 24, paddingHorizontal: 8 },
  progressTrack: {
    height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, overflow: 'hidden',
  },
  progressFill: { position: 'absolute', top: 0, height: 6, backgroundColor: '#3B82F6', borderRadius: 3 },
  checkRing: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center',
  },
  errorText: { color: '#B91C1C', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retryButton: {
    height: 54, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  retryButtonText: { fontSize: 15, fontWeight: '600', color: '#111827' },
  closeButton: {
    height: 54, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 32,
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  closeButtonText: { fontSize: 16, fontWeight: '600' },
});

export default OutroPage;
