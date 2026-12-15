import React from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet,
} from 'react-native';
import { t, enrichCustomDoc, customDocLabel } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import StepScaffold from '../widgets/StepScaffold';
import { IconArrowRight } from '../components/Icons';

const FALLBACK_ICON = 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png';

/** Documents personnalisés sélectionnables : ni chaînés, ni désactivés (conditionStatus: false). */
function selectableCustomDocuments(documents) {
  if (!Array.isArray(documents)) return [];
  return documents.filter((doc) => doc && typeof doc === 'object' &&
    doc.conditionStatus !== false &&
    !(doc.enableDocumentChain === true && typeof doc.previousDocumentKey === 'string' && doc.previousDocumentKey));
}

function textValue(source, key) {
  const value = source?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

const STANDARD_DOCUMENTS = [
  { key: 'id', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png' },
  { key: 'por', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png' },
  { key: 'permis', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/driver-license-card.png' },
  { key: 'passport', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/passport.png' },
];


function getCountryCodes(source) {
  if (!Array.isArray(source)) return [];
  const countryCodes = new Set();
  for (const item of source) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.value === 'string' && item.value.length > 0) {
      countryCodes.add(item.value.toUpperCase());
    }
    if (Array.isArray(item.countries)) {
      for (const nestedCountry of item.countries) {
        if (
          nestedCountry &&
          typeof nestedCountry === 'object' &&
          typeof nestedCountry.value === 'string' &&
          nestedCountry.value.length > 0
        ) {
          countryCodes.add(nestedCountry.value.toUpperCase());
        }
      }
    }
  }
  return [...countryCodes];
}

const DocumentTypePage = ({ controller }) => {
  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const activation = dash.kycDocumentTypeActivation ?? {};
  const customDocuments = controller.visibleCustomDocuments ?? selectableCustomDocuments(dash.kycCustomDocuments);
  const propertiesValidators = controller.requestConfig?.properties_validators ?? [];
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  const tintColor = uniformColor ? buttonColor : undefined;

  const activeStandard = STANDARD_DOCUMENTS.filter((doc) => activation[doc.key] === true);

  const documents = [
    ...activeStandard.map((doc) => ({
      keyName: doc.key,
      label: tr(`documentTypeStep.documents.${doc.key}`),
      iconUrl: doc.icon,
    })),
    ...customDocuments.map((doc) => {
      const enriched = enrichCustomDoc(doc, propertiesValidators);
      const icon = textValue(doc, 'icon');
      return {
        keyName: doc.key,
        label: customDocLabel(lang, enriched),
        iconUrl: icon || FALLBACK_ICON,
        raw: enriched,
      };
    }),
  ];

  const handleSelect = (doc) => {
    controller.selectDocumentType(doc.keyName, doc.raw);

    if (doc.raw) {
      const availableCountries = getCountryCodes(doc.raw.countries);
      const selectedCountry = controller.documentCountry?.toUpperCase();

      if (controller.shouldSkipCountryStepForCustomDocument?.(doc.raw)) {
        controller.selectDocumentCountry('');
        controller.nextStep();
        controller.nextStep();
        return;
      }

      if (selectedCountry && availableCountries.includes(selectedCountry)) {
        controller.selectDocumentCountry(selectedCountry);
        controller.nextStep();
        controller.nextStep();
        return;
      }
    }

    if (
      controller.hasWorldCountryForDocType(doc.keyName) &&
      doc.keyName === 'passport'
    ) {
      controller.selectDocumentCountry('');
      controller.nextStep();
      controller.nextStep();
      return;
    }
    controller.nextStep();
  };

  // Titre et description personnalisables (webviewConfig / contents-configs).
  const wc = controller.webviewConfig ?? {};
  const title = textValue(wc, 'documentType_title') || textValue(wc, 'document_type_title') ||
    tr('documentTypeStep.title');
  const description = textValue(wc, 'documentType_description') ||
    textValue(wc, 'document_type_description') || tr('documentTypeStep.description');

  return (
    <StepScaffold
      controller={controller}
      title={title}
      description={description}
    >
      <View style={{ marginTop: 20 }}>
        {documents.map((item, index) => (
          <React.Fragment key={item.keyName}>
            {index > 0 && <View style={{ height: 10 }} />}
            <TouchableOpacity
              style={styles.docRow}
              onPress={() => handleSelect(item)}
              activeOpacity={0.7}
            >
              <Image source={{ uri: item.iconUrl }} style={[styles.docIcon, tintColor ? { tintColor } : null]} resizeMode="contain" />
              <Text style={[styles.docLabel, ff]}>{item.label}</Text>
              <IconArrowRight size={20} color="#000000" />
            </TouchableOpacity>
          </React.Fragment>
        ))}
      </View>
    </StepScaffold>
  );
};

const styles = StyleSheet.create({
  docRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7F7F7',
    paddingHorizontal: 12, paddingVertical: 12, borderRadius: 4,
  },
  docIcon: { width: 36, height: 36 },
  docLabel: { flex: 1, fontSize: 15, fontWeight: '400', color: '#000000', marginLeft: 16 },
});

export default DocumentTypePage;
