import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { parseColor } from '../utils/color';
import { IconBack, IconZap } from '../components/Icons';

const CUSTOMER_ASSETS_BASE = 'https://customer-assets.eu-west-1.dataleon.ai';

export function resolveLogoUrl(value) {
  if (!value || typeof value !== 'string' || !value.trim()) return null;
  const clean = value.trim();
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  return `${CUSTOMER_ASSETS_BASE}/${clean}`;
}

export function getLogoInfo(dash) {
  const rawLogoUrl =
    dash.logoAppURL ?? dash.logoAppUrl ?? dash.logoAoppURL ?? dash.logoAoppUrl ??
    dash.logoURLApp ?? dash.faviconURLApp ?? dash.logo ?? null;
  return {
    logoUrl: resolveLogoUrl(rawLogoUrl),
    logoHeight: (typeof dash.logoHeight === 'number' && dash.logoHeight > 0 ? dash.logoHeight
      : typeof dash.logoAppHeight === 'number' && dash.logoAppHeight > 0 ? dash.logoAppHeight : 34),
    logoWidth: (typeof dash.logoWidth === 'number' && dash.logoWidth > 0 ? dash.logoWidth
      : typeof dash.logoAppWidth === 'number' && dash.logoAppWidth > 0 ? dash.logoAppWidth : 82),
  };
}

function stepLabel(lang) {
  if (lang?.startsWith('ar')) return 'خطوة';
  if (lang?.startsWith('fr')) return 'Étape';
  if (lang?.startsWith('es')) return 'Paso';
  if (lang?.startsWith('de')) return 'Schritt';
  if (lang?.startsWith('it')) return 'Fase';
  if (lang?.startsWith('pt')) return 'Etapa';
  if (lang?.startsWith('nl')) return 'Stap';
  return 'Step';
}

function progressSuffix(lang) {
  if (lang?.startsWith('ar')) return 'من التقدم';
  if (lang?.startsWith('fr')) return 'de progression';
  if (lang?.startsWith('es')) return 'de progreso';
  if (lang?.startsWith('de')) return 'Fortschritt';
  if (lang?.startsWith('it')) return 'di avanzamento';
  if (lang?.startsWith('pt')) return 'de progresso';
  if (lang?.startsWith('nl')) return 'voortgang';
  return 'progress';
}

/**
 * Shared page header — mirrors Flutter's DataleonStepHeader exactly.
 * Progress bar layout: [75%] [spacer] [Étape 3/4]
 *                      [==========================--]
 * Back button omitted when onBack is null/undefined (welcome page).
 */
const DataleonHeader = ({ controller, onBack }) => {
  const dash = controller.dashboardConfiguration ?? {};
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const lang = controller.languageCode ?? 'fr';

  const uniformColor = adConfig.uniformPrincipalColor === true;
  const buttonColor = parseColor(dash.buttonColor, '#111827');

  const { logoUrl, logoHeight, logoWidth } = getLogoInfo(dash);

  const progressEnabled = adConfig.progressBarEnabled === true;
  const progressCurrent = typeof adConfig.progressBarCurrent === 'number' ? adConfig.progressBarCurrent : 0;
  const progressTotal = typeof adConfig.progressBarTotal === 'number' ? adConfig.progressBarTotal : 0;
  const progressPct = progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 0;
  const progressFrac = progressTotal > 0 ? Math.min(1, Math.max(0, progressCurrent / progressTotal)) : 0;

  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  return (
    <View>
      {progressEnabled && progressTotal > 0 ? (
        <View style={styles.progressWrap}>
          {/* [75%  de progression] — one row, large bold % + smaller suffix */}
          <View style={styles.progressTopRow}>
            <Text style={[styles.progressPct, { color: buttonColor }, ff]}>{progressPct}%</Text>
            <Text style={[styles.progressSuffix, { color: buttonColor }, ff]}>{` ${progressSuffix(lang)}`}</Text>
          </View>
          {/* full-width bar */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressFrac * 100}%`, backgroundColor: buttonColor }]} />
          </View>
          {/* Étape 3/4 — right-aligned under bar */}
          <Text style={[styles.progressEtape, { color: buttonColor }, ff]}>
            {`${stepLabel(lang)} ${progressCurrent}/${progressTotal}`}
          </Text>
          <View style={styles.progressDivider} />
        </View>
      ) : null}

      <View style={styles.headerRow}>
        {onBack != null ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onBack}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
          >
            <IconBack size={18} color={uniformColor ? buttonColor : '#111827'} />
          </TouchableOpacity>
        ) : null}
        {onBack != null ? <View style={{ width: 4 }} /> : null}
        {logoUrl ? (
          <Image source={{ uri: logoUrl }} style={{ height: logoHeight, width: logoWidth }} resizeMode="contain" />
        ) : (
          <View style={[styles.logoFallback, { backgroundColor: buttonColor }]}>
            <IconZap size={16} color="#FFF" />
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  progressWrap: { paddingHorizontal: 24, paddingTop: 20 },
  progressTopRow: { flexDirection: 'row', alignItems: 'baseline', marginLeft: 36 },
  progressPct: { fontSize: 18, fontWeight: '800', lineHeight: 26 },
  progressSuffix: { fontSize: 10, fontWeight: '400' },
  progressTrack: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden', marginLeft: 36 },
  progressFill: { height: '100%', borderRadius: 999 },
  progressEtape: { fontSize: 10, fontWeight: '600', textAlign: 'right' },
  progressDivider: { height: 1, backgroundColor: '#E5E7EB', marginTop: 10 },
  headerRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 24, paddingTop: 14, paddingBottom: 8,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6',
    alignItems: 'center', justifyContent: 'center',
  },
  logoFallback: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
});

export default DataleonHeader;
