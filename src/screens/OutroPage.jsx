import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet, Linking, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconBack, IconCheck, IconZap } from '../components/Icons';

function docNameForPhase(phase) {
  switch (phase) {
    case 'front': return 'recto';
    case 'back': return 'verso';
    case 'face': return 'face';
    default: return phase;
  }
}

const OutroPage = ({ controller }) => {
  const [submitting, setSubmitting] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const timerRef = useRef(null);

  const ctrl = controller;
  const lang = ctrl.languageCode;
  const tr = (key, params) => t(lang, key, undefined, params);
  const dash = ctrl.dashboardConfiguration;
  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const logoUrl = dash.logo ?? dash.logoURLApp;

  const outroTitle = (() => {
    const wc = ctrl.webviewConfig;
    const outro = wc.outro;
    if (outro && typeof outro === 'object') {
      const title = outro.title;
      if (typeof title === 'string' && title.length > 0) return title;
    }
    return 'Merci !';
  })();

  const outroDescription = (() => {
    const wc = ctrl.webviewConfig;
    const outro = wc.outro;
    if (outro && typeof outro === 'object') {
      const desc = outro.description;
      if (typeof desc === 'string' && desc.length > 0) return desc;
    }
    return tr('outroStep.description');
  })();

  const buildFinalPayload = useCallback(() => {
    const request = ctrl.requestResult;
    const urls = [];
    const names = [];
    const forceTotalDocument = [];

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

  const startRedirectIfNeeded = useCallback(() => {
    const redirectEnabled = dash.enableRedirection === true;
    const redirectUrl = dash.configUrlRedirect;
    const delay = dash.redirectionTime ?? 0;

    if (!redirectEnabled || !redirectUrl || redirectUrl.length === 0) return;

    const seconds = delay <= 0 ? 5 : delay;
    setRemainingSeconds(seconds);

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev == null) return prev;
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          Linking.openURL(redirectUrl);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  }, [dash]);

  const submitFinalDocuments = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const payload = buildFinalPayload();
      await ctrl.apiService.submitFinishedDocuments(payload);
      setSubmitting(false);
      setSubmitted(true);
      startRedirectIfNeeded();
    } catch (e) {
      setSubmitting(false);
      setErrorMessage(e?.message ?? String(e));
    }
  }, [ctrl, buildFinalPayload, startRedirectIfNeeded]);

  useEffect(() => {
    submitFinalDocuments();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => ctrl.previousStep()}>
          <IconBack size={20} color="#111827" />
        </TouchableOpacity>
        <View style={{ width: 12 }} />
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            style={{ height: 28, width: 112 }}
            resizeMode="contain"
          />
        ) : null}
      </View>

      <View style={{ flex: 1 }} />

      <View style={styles.iconCircle}>
        <IconCheck size={40} color="#059669" />
      </View>
      <View style={{ height: 28 }} />
      <Text style={styles.title}>{outroTitle}</Text>
      <View style={{ height: 14 }} />
      <Text style={styles.description}>
        {submitting ? tr('outroStep.submitting') : outroDescription}
      </Text>
      <View style={{ height: 24 }} />

      {submitting && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: '60%' }]} />
        </View>
      )}

      {!submitting && errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}

      {remainingSeconds != null && submitted && (
        <Text style={styles.redirectText}>
          {tr('outroStep.redirect', { seconds: `${remainingSeconds}` })}
        </Text>
      )}

      <View style={{ flex: 1 }} />

      {errorMessage && !submitting ? (
        <TouchableOpacity
          style={styles.retryButton}
          onPress={submitFinalDocuments}
          activeOpacity={0.8}
        >
          <Text style={styles.retryButtonText}>{tr('outroStep.retry')}</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[styles.closeButton, { backgroundColor: buttonColor, opacity: submitting ? 0.5 : 1 }]}
        onPress={() => { if (!submitting) ctrl.finish(); }}
        activeOpacity={0.8}
      >
        <Text style={[styles.closeButtonText, { color: buttonTextColor }]}>
          {tr('outroStep.close')}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF', paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 16 },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center',
  },
  iconCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#ECFDF5',
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center',
  },
  title: {
    fontSize: 30, fontWeight: '800', color: '#111827', textAlign: 'center', lineHeight: 36,
  },
  description: { fontSize: 15, color: '#6B7280', textAlign: 'center', lineHeight: 24, paddingHorizontal: 8 },
  progressTrack: {
    height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, marginHorizontal: 20, overflow: 'hidden',
  },
  progressFill: { height: 6, backgroundColor: '#3B82F6', borderRadius: 3 },
  errorText: { color: '#B91C1C', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  redirectText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 14 },
  retryButton: {
    height: 54, borderRadius: 14, borderWidth: 1, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  retryButtonText: { fontSize: 15, fontWeight: '600', color: '#111827' },
  closeButton: {
    height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 32,
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  closeButtonText: { fontSize: 16, fontWeight: '600' },
});

export default OutroPage;
