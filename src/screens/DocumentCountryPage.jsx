import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, TextInput, FlatList,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { IconSearch, IconChevronRight } from '../components/Icons';
import { DataleonFlowStep } from '../flow/DataleonFlowStep';
import DataleonHeader from '../widgets/DataleonHeader';

const COUNTRY_NAMES = {
  AF: 'Afghanistan', ZA: 'Afrique du Sud', AL: 'Albanie', DZ: 'Algérie', DE: 'Allemagne',
  AD: 'Andorre', AO: 'Angola', AG: 'Antigua-et-Barbuda', SA: 'Arabie saoudite', AR: 'Argentine',
  AM: 'Arménie', AU: 'Australie', AT: 'Autriche', AZ: 'Azerbaïdjan', BS: 'Bahamas',
  BH: 'Bahreïn', BD: 'Bangladesh', BB: 'Barbade', BE: 'Belgique', BZ: 'Belize',
  BJ: 'Bénin', BT: 'Bhoutan', BY: 'Biélorussie', MM: 'Birmanie', BO: 'Bolivie',
  BA: 'Bosnie-Herzégovine', BW: 'Botswana', BR: 'Brésil', BN: 'Brunei', BG: 'Bulgarie',
  BF: 'Burkina Faso', BI: 'Burundi', KH: 'Cambodge', CM: 'Cameroun', CA: 'Canada',
  CV: 'Cap-Vert', CF: 'Centrafrique', CL: 'Chili', CN: 'Chine', CY: 'Chypre',
  CO: 'Colombie', KM: 'Comores', KP: 'Corée du Nord', KR: 'Corée du Sud', CR: 'Costa Rica',
  CI: "Côte d'Ivoire", HR: 'Croatie', CU: 'Cuba', DK: 'Danemark', DJ: 'Djibouti',
  DM: 'Dominique', EG: 'Égypte', AE: 'Émirats arabes unis', EC: 'Équateur', ER: 'Érythrée',
  ES: 'Espagne', EE: 'Estonie', SZ: 'Eswatini', US: 'États-Unis', ET: 'Éthiopie',
  FJ: 'Fidji', FI: 'Finlande', FR: 'France', GA: 'Gabon', GM: 'Gambie', GE: 'Géorgie',
  GH: 'Ghana', GR: 'Grèce', GD: 'Grenade', GT: 'Guatemala', GN: 'Guinée',
  GQ: 'Guinée équatoriale', GW: 'Guinée-Bissau', GY: 'Guyana', HT: 'Haïti', HN: 'Honduras',
  HU: 'Hongrie', IN: 'Inde', ID: 'Indonésie', IQ: 'Irak', IR: 'Iran', IE: 'Irlande',
  IS: 'Islande', IL: 'Israël', IT: 'Italie', JM: 'Jamaïque', JP: 'Japon', JO: 'Jordanie',
  KZ: 'Kazakhstan', KE: 'Kenya', KG: 'Kirghizistan', KI: 'Kiribati', KW: 'Koweït',
  LA: 'Laos', LS: 'Lesotho', LV: 'Lettonie', LB: 'Liban', LR: 'Liberia', LY: 'Libye',
  LI: 'Liechtenstein', LT: 'Lituanie', LU: 'Luxembourg', MK: 'Macédoine du Nord',
  MG: 'Madagascar', MY: 'Malaisie', MW: 'Malawi', MV: 'Maldives', ML: 'Mali', MT: 'Malte',
  MA: 'Maroc', MU: 'Maurice', MR: 'Mauritanie', MX: 'Mexique', FM: 'Micronésie',
  MD: 'Moldavie', MC: 'Monaco', MN: 'Mongolie', ME: 'Monténégro', MZ: 'Mozambique',
  NA: 'Namibie', NR: 'Nauru', NP: 'Népal', NI: 'Nicaragua', NE: 'Niger', NG: 'Nigeria',
  NO: 'Norvège', NZ: 'Nouvelle-Zélande', OM: 'Oman', UG: 'Ouganda', UZ: 'Ouzbékistan',
  PK: 'Pakistan', PW: 'Palaos', PS: 'Palestine', PA: 'Panama', PG: 'Papouasie-Nouvelle-Guinée',
  PY: 'Paraguay', NL: 'Pays-Bas', PE: 'Pérou', PH: 'Philippines', PL: 'Pologne',
  PT: 'Portugal', QA: 'Qatar', CD: 'RD Congo', CG: 'Congo', DO: 'République dominicaine',
  CZ: 'République tchèque', RO: 'Roumanie', GB: 'Royaume-Uni', RU: 'Russie', RW: 'Rwanda',
  KN: 'Saint-Kitts-et-Nevis', VC: 'Saint-Vincent-et-les-Grenadines', LC: 'Sainte-Lucie',
  SB: 'Salomon', SV: 'Salvador', WS: 'Samoa', ST: 'Sao Tomé-et-Príncipe', SN: 'Sénégal',
  RS: 'Serbie', SC: 'Seychelles', SL: 'Sierra Leone', SG: 'Singapour', SK: 'Slovaquie',
  SI: 'Slovénie', SO: 'Somalie', SD: 'Soudan', SS: 'Soudan du Sud', LK: 'Sri Lanka',
  SE: 'Suède', CH: 'Suisse', SR: 'Suriname', SY: 'Syrie', TJ: 'Tadjikistan', TZ: 'Tanzanie',
  TD: 'Tchad', TH: 'Thaïlande', TL: 'Timor oriental', TG: 'Togo', TO: 'Tonga',
  TT: 'Trinité-et-Tobago', TN: 'Tunisie', TM: 'Turkménistan', TR: 'Turquie', TV: 'Tuvalu',
  UA: 'Ukraine', UY: 'Uruguay', VU: 'Vanuatu', VA: 'Vatican', VE: 'Venezuela', VN: 'Vietnam',
  YE: 'Yémen', ZM: 'Zambie', ZW: 'Zimbabwe', world: 'Monde entier',
};

const ISO3_TO_ISO2 = {
  AFG: 'AF', ZAF: 'ZA', ALB: 'AL', DZA: 'DZ', DEU: 'DE', AND: 'AD', AGO: 'AO',
  ATG: 'AG', SAU: 'SA', ARG: 'AR', ARM: 'AM', AUS: 'AU', AUT: 'AT', AZE: 'AZ',
  BHS: 'BS', BHR: 'BH', BGD: 'BD', BRB: 'BB', BEL: 'BE', BLZ: 'BZ', BEN: 'BJ',
  BTN: 'BT', BLR: 'BY', MMR: 'MM', BOL: 'BO', BIH: 'BA', BWA: 'BW', BRA: 'BR',
  BRN: 'BN', BGR: 'BG', BFA: 'BF', BDI: 'BI', KHM: 'KH', CMR: 'CM', CAN: 'CA',
  CPV: 'CV', CAF: 'CF', CHL: 'CL', CHN: 'CN', CYP: 'CY', COL: 'CO', COM: 'KM',
  PRK: 'KP', KOR: 'KR', CRI: 'CR', CIV: 'CI', HRV: 'HR', CUB: 'CU', DNK: 'DK',
  DJI: 'DJ', DMA: 'DM', EGY: 'EG', ARE: 'AE', ECU: 'EC', ERI: 'ER', ESP: 'ES',
  EST: 'EE', SWZ: 'SZ', USA: 'US', ETH: 'ET', FJI: 'FJ', FIN: 'FI', FRA: 'FR',
  GAB: 'GA', GMB: 'GM', GEO: 'GE', GHA: 'GH', GRC: 'GR', GRD: 'GD', GTM: 'GT',
  GIN: 'GN', GNQ: 'GQ', GNB: 'GW', GUY: 'GY', HTI: 'HT', HND: 'HN', HUN: 'HU',
  IND: 'IN', IDN: 'ID', IRQ: 'IQ', IRN: 'IR', IRL: 'IE', ISL: 'IS', ISR: 'IL',
  ITA: 'IT', JAM: 'JM', JPN: 'JP', JOR: 'JO', KAZ: 'KZ', KEN: 'KE', KGZ: 'KG',
  KIR: 'KI', KWT: 'KW', LAO: 'LA', LSO: 'LS', LVA: 'LV', LBN: 'LB', LBR: 'LR',
  LBY: 'LY', LIE: 'LI', LTU: 'LT', LUX: 'LU', MKD: 'MK', MDG: 'MG', MYS: 'MY',
  MWI: 'MW', MDV: 'MV', MLI: 'ML', MLT: 'MT', MAR: 'MA', MUS: 'MU', MRT: 'MR',
  MEX: 'MX', FSM: 'FM', MDA: 'MD', MCO: 'MC', MNG: 'MN', MNE: 'ME', MOZ: 'MZ',
  NAM: 'NA', NRU: 'NR', NPL: 'NP', NIC: 'NI', NER: 'NE', NGA: 'NG', NOR: 'NO',
  NZL: 'NZ', OMN: 'OM', UGA: 'UG', UZB: 'UZ', PAK: 'PK', PLW: 'PW', PSE: 'PS',
  PAN: 'PA', PNG: 'PG', PRY: 'PY', NLD: 'NL', PER: 'PE', PHL: 'PH', POL: 'PL',
  PRT: 'PT', QAT: 'QA', COD: 'CD', COG: 'CG', DOM: 'DO', CZE: 'CZ', ROU: 'RO',
  GBR: 'GB', RUS: 'RU', RWA: 'RW', KNA: 'KN', VCT: 'VC', LCA: 'LC', SLB: 'SB',
  SLV: 'SV', WSM: 'WS', STP: 'ST', SEN: 'SN', SRB: 'RS', SYC: 'SC', SLE: 'SL',
  SGP: 'SG', SVK: 'SK', SVN: 'SI', SOM: 'SO', SDN: 'SD', SSD: 'SS', LKA: 'LK',
  SWE: 'SE', CHE: 'CH', SUR: 'SR', SYR: 'SY', TJK: 'TJ', TZA: 'TZ', TCD: 'TD',
  THA: 'TH', TLS: 'TL', TGO: 'TG', TON: 'TO', TTO: 'TT', TUN: 'TN', TKM: 'TM',
  TUR: 'TR', TUV: 'TV', UKR: 'UA', URY: 'UY', VUT: 'VU', VAT: 'VA', VEN: 'VE',
  VNM: 'VN', YEM: 'YE', ZMB: 'ZM', ZWE: 'ZW', HKG: 'HK', TWN: 'TW', MAC: 'MO', XKX: 'XK',
};

function toIso2(code) {
  const upper = code.toUpperCase();
  return ISO3_TO_ISO2[upper] ?? upper;
}

function countryDisplayName(code) {
  const upper = code.toUpperCase();
  if (COUNTRY_NAMES[upper]) return COUNTRY_NAMES[upper];
  const iso2 = ISO3_TO_ISO2[upper];
  if (iso2 && COUNTRY_NAMES[iso2]) return COUNTRY_NAMES[iso2];
  if (COUNTRY_NAMES[code]) return COUNTRY_NAMES[code];
  return code;
}

function countryFlag(code) {
  let iso2 = toIso2(code);
  if (iso2.length > 2) iso2 = iso2.substring(0, 2);
  if (iso2.length !== 2) return '';
  return String.fromCodePoint(
    ...iso2.split('').map((c) => 127397 + c.charCodeAt(0)),
  );
}

const DocumentCountryPage = ({ controller }) => {
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const lang = controller.languageCode;
  const tr = (key) => t(lang, key);
  const dash = controller.dashboardConfiguration;
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const buttonColor = parseColor(dash.buttonColor, '#3B82F6');
  const focusedBorderColor = uniformColor ? buttonColor : '#3B82F6';
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  const selectedDocumentType = controller.documentType;
  const customCountries = controller.activeChainedDocument?.countries ?? controller.selectedCustomDocument?.countries;
  const kycCountries = dash.kycCountries;
  const countriesSource =
    customCountries ??
    (kycCountries ? kycCountries[selectedDocumentType ?? ''] : undefined) ??
    [];

  const countryCodes = new Set();
  for (const item of countriesSource) {
    if (item && typeof item === 'object') {
      if (typeof item.value === 'string') countryCodes.add(item.value);
      if (Array.isArray(item.countries)) {
        for (const c of item.countries) {
          if (c && typeof c === 'object' && typeof c.value === 'string') {
            countryCodes.add(c.value);
          }
        }
      }
    }
  }

  const searchLower = search.trim().toLowerCase();
  const filtered = Array.from(countryCodes)
    .filter((code) => {
      const name = countryDisplayName(code).toLowerCase();
      return code.toLowerCase().includes(searchLower) || name.includes(searchLower);
    })
    .sort((a, b) => countryDisplayName(a).localeCompare(countryDisplayName(b)));

  return (
    <SafeAreaView style={styles.container}>
      <DataleonHeader
        controller={controller}
        onBack={() => {
          if (controller.activeChainedDocument) {
            controller.goToStep(DataleonFlowStep.chainedCustomDocument);
            return;
          }
          controller.previousStep();
        }}
      />

      <View style={styles.content}>
        <Text style={[styles.title, ff]}>{tr('documentCountry.title')}</Text>
        <Text style={[styles.description, ff]}>{tr('documentCountry.description')}</Text>

        <View style={[
          styles.searchContainer,
          searchFocused && { borderColor: focusedBorderColor, borderWidth: 1.5 },
        ]}>
          <IconSearch size={20} color="#9CA3AF" />
          <TextInput
            style={[styles.searchInput, ff]}
            placeholder={tr('documentCountry.searchPlaceholder')}
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.countryRow}
              onPress={() => {
                controller.selectDocumentCountry(item);
                controller.nextStep();
              }}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 20, minWidth: 24 }}>{countryFlag(item)}</Text>
              <Text style={[styles.countryName, ff]}>{countryDisplayName(item)}</Text>
              <IconChevronRight size={22} color="#9CA3AF" />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={[styles.noResults, ff]}>{tr('documentCountry.noResults')}</Text>
          }
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 8 },
  title: { fontSize: 24, fontWeight: '800', color: '#000000', lineHeight: 31 },
  description: { fontSize: 15, color: '#000000', lineHeight: 22.5, marginTop: 12 },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12,
    marginTop: 16, marginBottom: 16,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 14, marginLeft: 8, color: '#000' },
  countryRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#F3F4F6', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 14,
  },
  countryName: { flex: 1, fontSize: 16, color: '#111827', marginLeft: 14 },
  noResults: { fontSize: 15, color: '#9CA3AF', textAlign: 'center', marginTop: 20 },
});

export default DocumentCountryPage;
