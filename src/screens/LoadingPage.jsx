import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, ActivityIndicator, StyleSheet } from 'react-native';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';

// Hauteur fixe du logo : `logoHeight` du branding est réservé à l'en-tête.
const LOGO_HEIGHT = 48;
const LOGO_WIDTH = 160;
// Gris neutre quand le branding ne fournit pas de couleur principale.
const FALLBACK_BAR_COLOR = '#6A7282';

/**
 * Chargeur plein écran du parcours KYC, en deux phases :
 *  - phase 1 : petit spinner, jusqu'à la réponse du branding public
 *    (/config/chart) ;
 *  - phase 2 : logo du client (ou nom de l'application), barre de progression
 *    à sa couleur principale et une ligne « message · pourcentage ».
 */
const LoadingPage = ({ controller }) => {
  const [displayProgress, setDisplayProgress] = useState(0);
  const [logoFailed, setLogoFailed] = useState(false);
  const displayRef = useRef(0);
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  useEffect(() => {
    // ~60 fps, la barre rejoint en douceur la progression réelle.
    const timer = setInterval(() => {
      const target = controller.progress;
      if (target >= 100 && displayRef.current >= 99.5) {
        displayRef.current = 100;
      } else {
        displayRef.current += (target - displayRef.current) * 0.1;
      }
      setDisplayProgress(displayRef.current);
    }, 16);
    return () => clearInterval(timer);
  }, [controller]);

  const logoUrl = controller.brandingLogoUrl;
  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  // Phase 1 : spinner seul, pas de barre.
  if (!controller.isChartResolved) {
    return (
      <View style={styles.container} testID="loading-spinner">
        <View style={styles.center}>
          <ActivityIndicator size="small" color={FALLBACK_BAR_COLOR} />
        </View>
      </View>
    );
  }

  // Phase 2 : barre de progression avec branding et message de l'étape.
  const barColor = parseColor(controller.brandingPrincipalColor, FALLBACK_BAR_COLOR);
  const pct = Math.round(displayProgress);
  const fraction = Math.max(0, Math.min(1, displayProgress / 100));
  const messageKey = controller.loadingMessageKey;
  const message = messageKey ? t(controller.languageCode, `loadingScreen.${messageKey}`) : '';
  const statusLine = message ? `${message} · ${pct} %` : `${pct} %`;

  const appName = typeof controller.brandingAppName === 'string'
    ? controller.brandingAppName.trim()
    : '';

  let brand = null;
  if (logoUrl && !logoFailed) {
    brand = (
      <Image
        testID="loading-logo"
        source={{ uri: logoUrl }}
        style={styles.logo}
        resizeMode="contain"
        onError={() => setLogoFailed(true)}
      />
    );
  } else if (appName) {
    brand = <Text style={[styles.appName, ff]}>{appName}</Text>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.center}>
        {brand}
        <View style={[styles.barTrack, brand ? styles.barTrackWithBrand : null]}>
          <View
            testID="loading-bar-fill"
            style={[styles.barFill, { width: `${fraction * 100}%`, backgroundColor: barColor }]}
          />
        </View>
        <Text style={[styles.status, ff]}>{statusLine}</Text>
      </View>

      {/* Mention Dataleon : jamais en marque blanche ; tant que le workspace
          n'est pas résolu l'indicateur est inconnu, on ne l'affiche pas. */}
      {controller.isWorkspaceResolved && !controller.hideDataleonBranding ? (
        <Text style={[styles.disclaimer, ff]}>
          {'Cette opération est effectuée via la plateforme certifiée et sécurisée '}
          <Text style={[styles.disclaimerBold, ff]}>Dataleon</Text>
          .
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_WIDTH, height: LOGO_HEIGHT },
  appName: { fontSize: 20, fontWeight: '700', color: '#111827', textAlign: 'center' },
  barTrack: {
    width: 200, height: 6, borderRadius: 3, backgroundColor: '#E5E7EB', overflow: 'hidden',
  },
  barTrackWithBrand: { marginTop: 22 },
  barFill: { height: 6, borderRadius: 3 },
  status: { fontSize: 11, color: '#6B7280', marginTop: 12, textAlign: 'center' },
  disclaimer: {
    fontSize: 12, color: '#6B7280', textAlign: 'center',
    paddingHorizontal: 24, paddingBottom: 16,
  },
  disclaimerBold: { fontWeight: '600' },
});

export default LoadingPage;
