import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { parseColor } from '../utils/color';
import { IconBack } from '../components/Icons';
import { t } from '../i18n/localizations';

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
  // La config workspace fournit en général la HAUTEUR (logoHeight) mais pas la
  // largeur. On signale si une largeur explicite a été fournie : sinon la
  // largeur sera dérivée du ratio réel du logo pour respecter la hauteur.
  const hasConfigWidth =
    (typeof dash.logoWidth === 'number' && dash.logoWidth > 0) ||
    (typeof dash.logoAppWidth === 'number' && dash.logoAppWidth > 0);
  return {
    logoUrl: resolveLogoUrl(rawLogoUrl),
    logoHeight: (typeof dash.logoHeight === 'number' && dash.logoHeight > 0 ? dash.logoHeight
      : typeof dash.logoAppHeight === 'number' && dash.logoAppHeight > 0 ? dash.logoAppHeight : 34),
    logoWidth: (typeof dash.logoWidth === 'number' && dash.logoWidth > 0 ? dash.logoWidth
      : typeof dash.logoAppWidth === 'number' && dash.logoAppWidth > 0 ? dash.logoAppWidth : 82),
    hasConfigWidth,
  };
}

/**
 * Shared page header — mirrors Flutter's DataleonStepHeader (2.0.13).
 * Progress block (when progressBarEnabled):
 *   [75% progression]
 *   [==========================--]
 *                       [Étape 3/4]
 * Header row: [back?] [logo?] ......................
 * Back button omitted when onBack is null/undefined (welcome page).
 * No close button: the SDK does not impose one — the host app adds its own
 * close/dismiss control around the flow if it wants it (its own design).
 */
const DataleonHeader = ({ controller, onBack }) => {
  const dash = controller.dashboardConfiguration ?? {};
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const lang = controller.languageCode ?? 'fr';
  const [logoFailed, setLogoFailed] = React.useState(false);
  const [logoAspect, setLogoAspect] = React.useState(null);

  // Flutter : couleur client (buttonColor, repli #CF1744) pour la progression,
  // le retour et la fermeture — indépendamment de uniformPrincipalColor.
  const clientColor = parseColor(dash.buttonColor, '#CF1744');

  const { logoUrl, logoHeight, logoWidth, hasConfigWidth } = getLogoInfo(dash);

  // Pas de largeur dans la config : on mesure le logo pour dériver sa largeur
  // à partir de la hauteur demandée (sinon il serait bridé par la largeur par
  // défaut et apparaîtrait plus petit que la hauteur configurée).
  React.useEffect(() => {
    if (!logoUrl || hasConfigWidth || typeof Image.getSize !== 'function') return undefined;
    let active = true;
    Image.getSize(
      logoUrl,
      (w, h) => { if (active && w > 0 && h > 0) setLogoAspect(w / h); },
      () => {},
    );
    return () => { active = false; };
  }, [logoUrl, hasConfigWidth]);

  // Largeur finale : celle de la config si fournie, sinon hauteur × ratio réel
  // (repli sur logoWidth tant que la mesure n'est pas arrivée).
  const renderLogoWidth = hasConfigWidth
    ? logoWidth
    : (logoAspect ? Math.round(logoHeight * logoAspect) : logoWidth);

  const progressEnabled = adConfig.progressBarEnabled === true;
  const progressCurrent = typeof adConfig.progressBarCurrent === 'number' ? Math.trunc(adConfig.progressBarCurrent) : 0;
  const progressTotal = typeof adConfig.progressBarTotal === 'number' ? Math.trunc(adConfig.progressBarTotal) : 0;
  const progressFrac = progressTotal > 0 ? Math.min(1, Math.max(0, progressCurrent / progressTotal)) : 0;
  const progressPct = Math.round(progressFrac * 100);
  const stepText = progressTotal > 0
    ? `${t(lang, 'common.stepLabel')} ${progressCurrent}/${progressTotal}`
    : '';

  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  return (
    <View>
      {progressEnabled ? (
        <>
          <View style={styles.progressWrap} testID="header-progress">
            <View style={styles.progressTopRow}>
              <Text style={[styles.progressPct, { color: clientColor }, ff]}>{`${progressPct}%`}</Text>
              <Text style={[styles.progressSuffix, { color: clientColor }, ff]}>{t(lang, 'common.progressLabel')}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressFrac * 100}%`, backgroundColor: clientColor }]} />
            </View>
            <Text style={[styles.progressEtape, { color: clientColor }, ff]}>{stepText}</Text>
          </View>
          <View style={styles.progressDivider} />
        </>
      ) : null}

      <View style={styles.headerRow}>
        {onBack != null ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            testID="header-back"
          >
            <IconBack size={18} color={clientColor} />
          </TouchableOpacity>
        ) : null}
        <View style={{ width: 4 }} />
        {logoUrl && !logoFailed ? (
          <Image
            source={{ uri: logoUrl }}
            style={{ height: logoHeight, width: renderLogoWidth }}
            resizeMode="contain"
            onError={() => setLogoFailed(true)}
            testID="header-logo"
          />
        ) : null}
        <View style={{ flex: 1 }} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  progressWrap: { paddingLeft: 56, paddingRight: 28, paddingTop: 22, maxWidth: 56 + 292 + 28 },
  progressTopRow: { flexDirection: 'row', alignItems: 'flex-end' },
  progressPct: { fontSize: 18, fontWeight: '800', lineHeight: 18 },
  progressSuffix: { fontSize: 10, fontWeight: '500', lineHeight: 10, marginLeft: 3, marginBottom: 1 },
  progressTrack: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden', marginTop: 6 },
  progressFill: { height: '100%', borderRadius: 999 },
  progressEtape: { fontSize: 10, fontWeight: '500', lineHeight: 10, textAlign: 'right', marginTop: 4 },
  progressDivider: { height: 1, backgroundColor: '#E5E7EB', marginTop: 10, marginHorizontal: 28 },
  headerRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingLeft: 24, paddingRight: 28, paddingTop: 14, paddingBottom: 8,
  },
  iconBtn: { padding: 2, borderRadius: 8 },
});

export default DataleonHeader;
