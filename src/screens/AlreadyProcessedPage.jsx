import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { IconCheck } from '../components/Icons';

const AlreadyProcessedPage = ({ controller, onClose }) => {
  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.center}>
        <View style={styles.iconCircle}>
          <IconCheck size={36} color="#FFF" />
        </View>
        <View style={{ height: 24 }} />
        <Text style={[styles.title, ff]}>{tr('common.alreadyProcessedTitle')}</Text>
        <View style={{ height: 8 }} />
        <Text style={[styles.description, ff]}>{tr('common.alreadyProcessedDesc')}</Text>
        <View style={{ height: 32 }} />
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose ?? (() => controller.cancel())}
          activeOpacity={0.8}
        >
          <Text style={[styles.closeText, ff]}>{tr('common.close')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 36 },
  iconCircle: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#059669',
    alignItems: 'center', justifyContent: 'center',
  },
  title: {
    fontSize: 22, fontWeight: '700', color: '#111827', textAlign: 'center', letterSpacing: -0.4,
  },
  description: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', lineHeight: 22.4 },
  closeButton: {
    width: '100%', height: 52, borderRadius: 14, backgroundColor: '#059669',
    alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ ios: { shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 }, android: { elevation: 4 } }),
  },
  closeText: { color: '#FFF', fontWeight: '600', fontSize: 15, letterSpacing: 0.3 },
});

export default AlreadyProcessedPage;
