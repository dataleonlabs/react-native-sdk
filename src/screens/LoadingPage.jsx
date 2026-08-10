import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';

const LoadingPage = ({ controller }) => {
  const [displayProgress, setDisplayProgress] = useState(0);
  const displayRef = useRef(0);
  const timerRef = useRef();

  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  useEffect(() => {
    timerRef.current = setInterval(() => {
      const target = controller.progress;
      if (target >= 100 && displayRef.current >= 99.5) {
        displayRef.current = 100;
      } else {
        const diff = target - displayRef.current;
        displayRef.current += diff * 0.1;
      }
      setDisplayProgress(displayRef.current);
    }, 16);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [controller]);

  const progressFraction = displayProgress / 100;

  return (
    <View style={styles.container}>
      <View style={styles.center}>
        <View style={styles.barContainer}>
          <View style={[styles.barFill, { flex: progressFraction }]} />
          <View style={{ flex: 1 - progressFraction }} />
        </View>
        <Text style={[styles.percentage, ff]}>{Math.round(displayProgress)}%</Text>
      </View>
      <Text style={[styles.disclaimer, ff]}>
        {'Cette opération est effectuée via la plateforme certifiée et sécurisée '}
        <Text style={[styles.disclaimerBold, ff]}>Dataleon</Text>
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  barContainer: {
    width: 160, height: 8, borderRadius: 4, backgroundColor: '#E5E7EB',
    flexDirection: 'row', overflow: 'hidden',
  },
  barFill: { backgroundColor: '#6B7280', borderRadius: 4 },
  percentage: { fontSize: 12, color: '#6B7280', marginTop: 12 },
  disclaimer: {
    fontSize: 12, color: '#9CA3AF', textAlign: 'center',
    paddingHorizontal: 24, paddingBottom: 16,
  },
  disclaimerBold: { fontWeight: '700' },
});

export default LoadingPage;
