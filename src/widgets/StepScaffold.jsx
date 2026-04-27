import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconBack, IconZap } from '../components/Icons';

const StepScaffold = ({
  controller,
  title,
  description,
  children,
  bottom,
}) => {
  const dash = controller.dashboardConfiguration;
  const logoUrl = dash.logo ?? dash.logoURLApp;
  const logoHeight = dash.logoHeight ?? 24;

  return (
    <SafeAreaView style={styles.container}>
      {/* ---- HEADER (fixed) ---- */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => controller.previousStep()}>
          <IconBack size={20} color="#111827" />
        </TouchableOpacity>
        <View style={{ width: 8 }} />
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            style={{ height: logoHeight, width: logoHeight * 3 }}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.logoFallback}>
            <IconZap size={16} color="#FFF" />
          </View>
        )}
      </View>

      {/* ---- BODY (scrollable, takes all remaining space) ---- */}
      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
        {children}
      </ScrollView>

      {/* ---- FOOTER (fixed at bottom) ---- */}
      {bottom ? <View style={styles.bottom}>{bottom}</View> : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFallback: {
    width: 36,
    height: 36,
    backgroundColor: '#111827',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 31,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    marginTop: 12,
  },
  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
});

export default StepScaffold;
