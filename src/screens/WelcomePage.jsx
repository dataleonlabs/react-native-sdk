import React, { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, Image, ScrollView, TextInput,
  StyleSheet, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import {
  IconBack, IconArrowRight, IconChevronDown, IconChevronRight, IconSearch,
  IconCamera, IconIdCard, IconSelfie, IconShield, IconZap, IconGlobe,
} from '../components/Icons';

const LANGUAGES = [
  { code: 'fr', label: 'Français', flag: '🇫🇷', short: 'FRA' },
  { code: 'en', label: 'English', flag: '🇬🇧', short: 'GB' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦', short: 'SA' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪', short: 'DEU' },
  { code: 'it', label: 'Italiano', flag: '🇮🇹', short: 'ITA' },
  { code: 'pt', label: 'Português', flag: '🇵🇹', short: 'PRT' },
  { code: 'es', label: 'Español', flag: '🇪🇸', short: 'ESP' },
  { code: 'nl', label: 'Nederlands', flag: '🇳🇱', short: 'NLD' },
];

const WelcomePage = ({ controller }) => {
  const [langPageOpen, setLangPageOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [tempLang, setTempLang] = useState(controller.languageCode);
  const lang = controller.languageCode;
  const tr = (key, params) => t(lang, key, undefined, params);

  const dash = controller.dashboardConfiguration;
  const applicationName = dash.applicationName ?? 'Dataleon';
  const logoUrl = dash.logo ?? dash.logoURLApp;
  const logoHeight = dash.logoHeight ?? 30;
  const buttonColor = parseColor(dash.buttonColor, '#222222');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const accentColor = parseColor(dash.buttonColor, '#E8505B');
  const cguUrl = dash.configUrlCgu;
  const privacyUrl = dash.configUrlPrivacyPolicy;

  const selectedLanguage =
    LANGUAGES.find((l) => l.code === controller.languageCode) ?? LANGUAGES[0];

  const openLink = (url) => {
    if (url && url.length > 0) {
      const { Linking } = require('react-native');
      Linking.openURL(url);
    }
  };

  const filteredLangs = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.label.toLowerCase().includes(q) ||
        l.short.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q),
    );
  }, [langSearch]);

  // ========== LANGUAGE PAGE ==========
  if (langPageOpen) {
    return (
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.langHeader}>
          <TouchableOpacity
            style={styles.langBackBtn}
            onPress={() => { setLangPageOpen(false); setLangSearch(''); }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <IconBack size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.langHeaderTitle}>{tr('common.selectLanguage')}</Text>
        </View>

        {/* Search */}
        <View style={styles.langSearchWrap}>
          <IconSearch size={18} color="#9CA3AF" />
          <TextInput
            style={styles.langSearchInput}
            placeholder={tr('common.search')}
            placeholderTextColor="#9CA3AF"
            value={langSearch}
            onChangeText={setLangSearch}
            autoCorrect={false}
          />
        </View>

        {/* Grid */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.langGrid} showsVerticalScrollIndicator={false}>
          {filteredLangs.map((item) => {
            const isSelected = tempLang === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                style={[
                  styles.langCard,
                  isSelected && {
                    backgroundColor: accentColor + '15',
                    borderColor: accentColor,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setTempLang(item.code)}
                activeOpacity={0.7}
              >
                <Text style={styles.langCardFlag}>{item.flag}</Text>
                <Text style={[
                  styles.langCardLabel,
                  isSelected && { color: accentColor, fontWeight: '700' },
                ]}>
                  {item.short}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Continue button */}
        <View style={styles.langFooter}>
          <TouchableOpacity
            style={[styles.langContinueBtn, { backgroundColor: accentColor }]}
            onPress={() => {
              controller.setLanguage(tempLang);
              setLangPageOpen(false);
              setLangSearch('');
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.langContinueText}>{tr('common.continue')}</Text>
            <IconChevronRight size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
        {/* ---- HEADER (fixed) ---- */}
        <View style={styles.logoContainer}>
          {logoUrl ? (
            <Image
              source={{ uri: logoUrl }}
              style={{ height: logoHeight, width: logoHeight * 4 }}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.logoFallback}>
              <IconZap size={16} color="#FFF" />
            </View>
          )}
        </View>

        {/* ---- BODY (scrollable, takes remaining space) ---- */}
        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.preambuleText}>
            <Text style={{ fontWeight: '700' }}>{applicationName} </Text>
            <Text>{tr('intro.preambule', { appName: '' })}</Text>
            <Text style={{ fontWeight: '700' }}>2 minutes</Text>
            <Text>.</Text>
          </Text>

          <Text style={styles.sectionTitle}>{tr('intro.preambleTitle')}</Text>
          <Text style={styles.requirementsTitle}>{tr('intro.requirements.title')}</Text>

          <RequirementItem icon={<IconCamera size={22} color="#000000" />} text={tr('intro.requirements.rearCamera')} />
          <RequirementItem icon={<IconIdCard size={22} color="#000000" />} text={tr('intro.requirements.idDocument')} />
          <RequirementItem icon={<IconSelfie size={22} color="#000000" />} text={tr('intro.requirements.frontCamera')} />

          <View style={styles.securityBox}>
            <IconShield size={22} color="#555454" />
            <Text style={styles.securityText}>{tr('intro.dataSecurity')}</Text>
          </View>
        </ScrollView>

        {/* ---- FOOTER (fixed at bottom) ---- */}
        <View style={styles.bottom}>
          <TouchableOpacity
            style={styles.languagePicker}
            onPress={() => { setTempLang(controller.languageCode); setLangPageOpen(true); }}
          >
            <IconGlobe size={18} color="#6B7280" />
            <Text style={styles.languageLabel}>{selectedLanguage.flag} {selectedLanguage.label}</Text>
            <IconChevronDown size={18} color="#9CA3AF" />
          </TouchableOpacity>

          <Text style={styles.termsText}>
            {tr('intro.termsNotice')}
            <Text style={styles.link} onPress={() => openLink(cguUrl)}>
              {tr('intro.termsOfUse')}
            </Text>
            {tr('intro.and')}
            <Text style={styles.link} onPress={() => openLink(privacyUrl)}>
              {tr('intro.privacyPolicy')}
            </Text>
            .
          </Text>

          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: buttonColor }]}
            onPress={() => controller.nextStep()}
            activeOpacity={0.8}
          >
            <Text style={[styles.ctaText, { color: buttonTextColor }]}>
              {tr('intro.startVerification')}
            </Text>
            <IconArrowRight size={18} color={buttonTextColor} />
          </TouchableOpacity>
        </View>

    </SafeAreaView>
  );
};

const RequirementItem = ({ icon, text }) => (
  <View style={styles.requirementRow}>
    <View style={styles.requirementIconWrap}>{icon}</View>
    <Text style={styles.requirementText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  logoContainer: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12 },
  logoFallback: {
    width: 36, height: 36, backgroundColor: '#111827', borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  scrollContent: { flex: 1, paddingHorizontal: 24 },
  preambuleText: { fontSize: 15, color: '#374151', lineHeight: 23 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: '#111827', marginTop: 28, letterSpacing: -0.3 },
  requirementsTitle: { fontSize: 15, color: '#374151', lineHeight: 22, marginTop: 14 },
  requirementRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  requirementIconWrap: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#f3f4f6',
    alignItems: 'center', justifyContent: 'center',
  },
  requirementText: { fontSize: 15, color: '#374151', lineHeight: 22, flex: 1, marginLeft: 12 },
  securityBox: {
    flexDirection: 'row', backgroundColor: '#f3f4f6', borderRadius: 14,
    padding: 16, marginTop: 24, alignItems: 'center',
  },
  securityText: { fontSize: 13, color: '#000000', lineHeight: 19, flex: 1, marginLeft: 12 },
  bottom: { paddingHorizontal: 24, paddingBottom: 24, paddingTop: 8 },
  languagePicker: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12,
    backgroundColor: '#FAFAFA',
  },
  languageLabel: { flex: 1, fontSize: 14, fontWeight: '500', color: '#374151', marginLeft: 10 },
  termsText: { fontSize: 12, color: '#6B7280', lineHeight: 19, marginTop: 14 },
  link: { color: '#4F46E5', textDecorationLine: 'underline' },
  ctaButton: {
    flexDirection: 'row', height: 54, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginTop: 14,
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  ctaText: { fontSize: 16, fontWeight: '600', marginRight: 8 },
  // Language page
  langHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16,
  },
  langBackBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  langHeaderTitle: { fontSize: 22, fontWeight: '700', color: '#111827', letterSpacing: -0.3 },
  langSearchWrap: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 20,
    backgroundColor: '#F3F4F6', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    marginBottom: 16, gap: 10,
  },
  langSearchInput: { flex: 1, fontSize: 15, color: '#111827', padding: 0 },
  langGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, paddingBottom: 20,
  },
  langCard: {
    width: '31%', marginHorizontal: '1.16%', marginBottom: 12, alignItems: 'center',
    justifyContent: 'center', paddingVertical: 28, borderRadius: 16,
    backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: 'transparent',
    aspectRatio: 0.78,
  },
  langCardFlag: { fontSize: 42, marginBottom: 10 },
  langCardLabel: { fontSize: 15, fontWeight: '700', color: '#374151', letterSpacing: 0.5 },
  langFooter: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 },
  langContinueBtn: {
    flexDirection: 'row', height: 54, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', gap: 8,
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }),
  },
  langContinueText: { fontSize: 17, fontWeight: '600', color: '#FFF' },
});

export default WelcomePage;
