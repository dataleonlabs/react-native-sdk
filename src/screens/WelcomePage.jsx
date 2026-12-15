import React, { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  StyleSheet, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import {
  IconBack, IconArrowRight, IconChevronDown, IconChevronRight, IconSearch,
  IconCamera, IconIdCard, IconSelfie, IconShield, IconGlobe,
} from '../components/Icons';
import DataleonHeader from '../widgets/DataleonHeader';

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
  const adConfig = controller.advancedDesignConfiguration ?? {};

  const applicationName = dash.applicationName ?? 'Dataleon';
  const buttonColor = parseColor(dash.buttonColor, '#222222');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const accentColor = parseColor(dash.buttonColor, '#E8505B');
  const cguUrl = dash.configUrlCgu;
  const privacyUrl = dash.configUrlPrivacyPolicy;

  const uniformColor = adConfig.uniformPrincipalColor === true;
  const languageDisabled = adConfig.languageSelectionDisabled === true;
  const termsDisabled = adConfig.termsAndConditionsDisabled === true;

  const iconColor = uniformColor ? accentColor : '#000000';
  const linkColor = uniformColor ? accentColor : '#2563EB';

  // Textes personnalisés du workspace (webviewConfig / contents-configs).
  const wc = controller.webviewConfig ?? {};
  const textOf = (value) => (typeof value === 'string' ? value.trim() : '');
  const introTitle = textOf(wc.intro_title);
  const introPreambule = textOf(wc.intro_preambule);
  const introTerms = textOf(wc.intro_terms);

  // Marque blanche : la phrase par défaut cite Dataleon dans toutes les
  // langues, elle disparaît. Un `intro_preambule` du client est conservé.
  const showCustomPreambule = introPreambule.length > 0;
  const showFallbackPreambule = !showCustomPreambule && !controller.hideDataleonBranding;

  // Custom font — injected inline since RN's Text.defaultProps doesn't cascade
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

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
        <View style={styles.langHeader}>
          <TouchableOpacity
            style={styles.langBackBtn}
            onPress={() => { setLangPageOpen(false); setLangSearch(''); }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <IconBack size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={[styles.langHeaderTitle, ff]}>
            {t(lang, 'common.selectLanguage', tr('common.language'))}
          </Text>
        </View>

        <View style={styles.langSearchWrap}>
          <IconSearch size={18} color="#9CA3AF" />
          <TextInput
            style={styles.langSearchInput}
            placeholder={t(lang, 'common.search', 'Search')}
            placeholderTextColor="#9CA3AF"
            value={langSearch}
            onChangeText={setLangSearch}
            autoCorrect={false}
          />
        </View>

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
      {/* Header — no back button on welcome page (same as Flutter) */}
      <DataleonHeader controller={controller} />

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {showCustomPreambule ? (
          <Text style={[styles.preambuleText, ff]}>{introPreambule}</Text>
        ) : null}
        {showFallbackPreambule ? (
          <Text style={[styles.preambuleText, ff]}>
            <Text style={[{ fontWeight: '700' }, ff]}>{applicationName} </Text>
            <Text style={ff}>{tr('intro.preambule', { appName: '' })}</Text>
            <Text style={[{ fontWeight: '700' }, ff]}>2 minutes</Text>
            <Text style={ff}>.</Text>
          </Text>
        ) : null}

        <Text
          style={[
            styles.sectionTitle,
            showCustomPreambule || showFallbackPreambule ? styles.sectionTitleSpaced : null,
            ff,
          ]}
        >
          {introTitle || tr('intro.preambleTitle')}
        </Text>
        <Text style={[styles.requirementsTitle, ff]}>{tr('intro.requirements.title')}</Text>

        <RequirementItem icon={<IconCamera size={22} color={iconColor} />} text={tr('intro.requirements.rearCamera')} iconBg={uniformColor ? buttonColor + '15' : '#f3f4f6'} ff={ff} />
        <RequirementItem icon={<IconIdCard size={22} color={iconColor} />} text={tr('intro.requirements.idDocument')} iconBg={uniformColor ? buttonColor + '15' : '#f3f4f6'} ff={ff} />
        <RequirementItem icon={<IconSelfie size={22} color={iconColor} />} text={tr('intro.requirements.frontCamera')} iconBg={uniformColor ? buttonColor + '15' : '#f3f4f6'} ff={ff} />

        <View style={styles.securityBox}>
          <IconShield size={22} color="#000000" />
          <Text style={[styles.securityText, ff]}>{tr('intro.dataSecurity')}</Text>
        </View>
      </ScrollView>

      <View style={styles.bottom}>
        {!languageDisabled ? (
          <TouchableOpacity
            style={styles.languagePicker}
            onPress={() => { setTempLang(controller.languageCode); setLangPageOpen(true); }}
          >
            <IconGlobe size={18} color="#6B7280" />
            <Text style={[styles.languageLabel, ff]}>{selectedLanguage.flag} {selectedLanguage.label}</Text>
            <IconChevronDown size={18} color="#9CA3AF" />
          </TouchableOpacity>
        ) : null}

        {!termsDisabled && introTerms ? (
          <Text style={[styles.termsText, ff]}>{introTerms}</Text>
        ) : null}
        {!termsDisabled && !introTerms ? (
          <Text style={[styles.termsText, ff]}>
            {tr('intro.termsNotice')}
            <Text style={[styles.link, { color: linkColor }, ff]} onPress={() => openLink(cguUrl)}>
              {tr('intro.termsOfUse')}
            </Text>
            {tr('intro.and')}
            <Text style={[styles.link, { color: linkColor }, ff]} onPress={() => openLink(privacyUrl)}>
              {tr('intro.privacyPolicy')}
            </Text>
            .
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.ctaButton, { backgroundColor: buttonColor }]}
          onPress={() => controller.nextStep()}
          activeOpacity={0.8}
        >
          <Text style={[styles.ctaText, { color: buttonTextColor }, ff]}>
            {tr('intro.startVerification')}
          </Text>
          <IconArrowRight size={18} color={buttonTextColor} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const RequirementItem = ({ icon, text, iconBg, ff }) => (
  <View style={styles.requirementRow}>
    <View style={[styles.requirementIconWrap, { backgroundColor: iconBg ?? '#f3f4f6' }]}>{icon}</View>
    <Text style={[styles.requirementText, ff]}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  scrollContent: { flex: 1, paddingHorizontal: 24 },
  preambuleText: { fontSize: 15, color: '#000000', lineHeight: 22.5, marginTop: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#111827', marginTop: 12 },
  // Comme la webview (paragraphe `mb-3`, titre sans marge haute) : 12 px.
  sectionTitleSpaced: { marginTop: 12 },
  requirementsTitle: { fontSize: 15, color: '#000000', lineHeight: 22.5, marginTop: 12 },
  requirementRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  requirementIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  requirementText: { fontSize: 15, color: '#000000', lineHeight: 21, flex: 1, marginLeft: 12 },
  securityBox: {
    flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 12,
    padding: 14, marginTop: 20, alignItems: 'flex-start',
  },
  securityText: { fontSize: 13, color: '#000000', lineHeight: 19.5, flex: 1, marginLeft: 10 },
  bottom: { paddingHorizontal: 24, paddingBottom: 24, paddingTop: 8 },
  languagePicker: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#FAFAFA', borderRadius: 8,
  },
  languageLabel: { flex: 1, fontSize: 14, fontWeight: '500', color: '#374151', marginLeft: 10 },
  termsText: { fontSize: 13, color: '#000000', lineHeight: 19.5, marginTop: 14 },
  link: { textDecorationLine: 'underline' },
  ctaButton: {
    flexDirection: 'row', height: 54, borderRadius: 8,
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
