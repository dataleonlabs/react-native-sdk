import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DataleonHeader from './DataleonHeader';

const StepScaffold = ({
  controller,
  title,
  description,
  children,
  bottom,
  onBack,
}) => {
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  return (
    <SafeAreaView style={styles.container}>
      <DataleonHeader
        controller={controller}
        onBack={onBack ?? (() => controller.previousStep())}
      />

      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, ff]}>{title}</Text>
        {description ? <Text style={[styles.description, ff]}>{description}</Text> : null}
        {children}
      </ScrollView>

      {bottom ? <View style={styles.bottom}>{bottom}</View> : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollBody: { flex: 1 },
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
