import React from 'react';
import {
  View, Text, TouchableOpacity, Image, StyleSheet,
} from 'react-native';
import { t, enrichCustomDoc, customDocLabel } from '../i18n/localizations';
import StepScaffold from '../widgets/StepScaffold';
import { IconChevronRight } from '../components/Icons';

const STANDARD_DOCUMENTS = [
  { key: 'id', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png' },
  { key: 'por', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png' },
  { key: 'permis', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/driver-license-card.png' },
  { key: 'passport', icon: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/passport.png' },
];

const DocumentTypePage = ({ controller }) => {
  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const activation = dash.kycDocumentTypeActivation ?? {};
  const customDocuments = dash.kycCustomDocuments ?? [];
  const propertiesValidators = controller.requestConfig?.properties_validators ?? [];

  const activeStandard = STANDARD_DOCUMENTS.filter((doc) => activation[doc.key] === true);

  const documents = [
    ...activeStandard.map((doc) => ({
      keyName: doc.key,
      label: tr(`documentTypeStep.documents.${doc.key}`),
      iconUrl: doc.icon,
    })),
    ...customDocuments.map((doc) => {
      const enriched = enrichCustomDoc(doc, propertiesValidators);
      return {
        keyName: doc.key,
        label: customDocLabel(lang, enriched),
        iconUrl: 'https://customer-assets.eu-west-1.dataleon.ai/kyc-assets/external-id-card-branding-yogi-aprelliyanto-detailed-outline-yogi-aprelliyanto.png',
        raw: enriched,
      };
    }),
  ];

  const handleSelect = (doc) => {
    controller.selectDocumentType(doc.keyName, doc.raw);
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

  return (
    <StepScaffold
      controller={controller}
      title={tr('documentTypeStep.title')}
      description={tr('documentTypeStep.description')}
    >
      <View style={{ marginTop: 12 }}>
        {documents.map((item, index) => (
          <React.Fragment key={item.keyName}>
            {index > 0 && <View style={{ height: 10 }} />}
            <TouchableOpacity
              style={styles.docRow}
              onPress={() => handleSelect(item)}
              activeOpacity={0.7}
            >
                <Image
                  source={{ uri: item.iconUrl }}
                  style={styles.docIcon}
                  resizeMode="contain"
                />
              <Text style={styles.docLabel}>{item.label}</Text>
              <IconChevronRight size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </React.Fragment>
        ))}
      </View>
    </StepScaffold>
  );
};

const styles = StyleSheet.create({
  docRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#F3F4F6',
    paddingHorizontal: 16, paddingVertical: 16,
  },
  iconContainer: {
    width: 40, height: 40, backgroundColor: '#FFF',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
  docIcon: { width: 34, height: 34 },
  docLabel: { flex: 1, fontSize: 16, fontWeight: '500', color: '#111827', marginLeft: 14 },
});

export default DocumentTypePage;
