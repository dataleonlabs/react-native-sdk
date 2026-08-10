import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Modal,
  Alert,
} from 'react-native';

// Import SDK from parent directory
import { DataleonConfig } from '../src/core/DataleonConfig';
import { DataleonStatus } from '../src/core/DataleonStatus';
import DataleonFlowScreen from '../src/screens/DataleonFlowScreen';

// ---- Config — replace with your own backend-provided credentials ----
const config = new DataleonConfig({
  sessionId: 'YOUR_SESSION_ID',
  token: 'YOUR_BACKEND_TOKEN',
});

export default function App() {
  const [lastResult, setLastResult] = useState('No verification started yet');
  const [flowVisible, setFlowVisible] = useState(false);
  const [modalMode, setModalMode] = useState(false);

  const handleResult = (result) => {
    const msg = `Status: ${result.status}${result.error ? `\nError: ${result.error}` : ''}`;
    setLastResult(msg);
    setFlowVisible(false);

    if (result.status === DataleonStatus.finished) {
      Alert.alert('SDK result', 'Finished');
    } else if (result.status === DataleonStatus.canceled) {
      Alert.alert('SDK result', 'Canceled');
    } else if (result.status === DataleonStatus.failed) {
      Alert.alert('SDK result', `Failed: ${result.error ?? ''}`);
    } else if (result.status === DataleonStatus.error) {
      Alert.alert('SDK result', `Error: ${result.error ?? ''}`);
    }
  };

  // Full screen
  const openFullScreen = () => {
    setModalMode(false);
    setFlowVisible(true);
  };

  // Modal (bottom sheet)
  const openModal = () => {
    setModalMode(true);
    setFlowVisible(true);
  };

  // Full screen mode — the SDK handles everything (camera auto-detected)
  if (flowVisible && !modalMode) {
    return (
      <View style={styles.fullscreen}>
        <DataleonFlowScreen
          config={config}
          onResult={handleResult}
          onClose={() => setFlowVisible(false)}
        />
      </View>
    );
  }

  return (
    <>
      {/* Bottom sheet modal */}
      <Modal
        visible={flowVisible && modalMode}
        transparent
        animationType="slide"
        onRequestClose={() => setFlowVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalDismiss}
            activeOpacity={1}
            onPress={() => setFlowVisible(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <DataleonFlowScreen
              config={config}
              onResult={handleResult}
              onClose={() => setFlowVisible(false)}
            />
          </View>
        </View>
      </Modal>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <StatusBar barStyle="dark-content" />

        {/* Header */}
        <View style={styles.card}>
          <Text style={styles.icon}>{'🛡️'}</Text>
          <Text style={styles.heading}>Dataleon SDK Test</Text>
          <Text style={styles.subtitle}>
            Bare React Native (no Expo). The SDK auto-detects
            react-native-vision-camera for camera access.
          </Text>
        </View>

        {/* Full screen */}
        <TouchableOpacity style={styles.filledButton} onPress={openFullScreen} activeOpacity={0.8}>
          <Text style={styles.filledButtonText}>Open Full Screen</Text>
        </TouchableOpacity>

        {/* Modal */}
        <TouchableOpacity style={styles.outlinedButton} onPress={openModal} activeOpacity={0.8}>
          <Text style={styles.outlinedButtonText}>Open in Modal</Text>
        </TouchableOpacity>

        {/* Result */}
        <View style={styles.resultCard}>
          <Text style={styles.resultLabel}>Last result</Text>
          <Text style={styles.resultText}>{lastResult}</Text>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 24, flexGrow: 1 },
  fullscreen: { flex: 1, backgroundColor: '#FFFFFF' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalDismiss: { height: '15%' },
  modalSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  modalHandle: {
    width: 40, height: 5, borderRadius: 2.5,
    backgroundColor: '#D1D5DB', alignSelf: 'center', marginTop: 10, marginBottom: 4,
  },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24,
    alignItems: 'center', marginBottom: 24,
  },
  icon: { fontSize: 48, marginBottom: 12 },
  heading: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  filledButton: {
    backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginBottom: 12,
  },
  filledButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  outlinedButton: {
    borderWidth: 2, borderColor: '#111827', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginBottom: 24,
  },
  outlinedButtonText: { color: '#111827', fontSize: 16, fontWeight: '600' },
  resultCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  resultLabel: { fontSize: 12, fontWeight: '600', color: '#9CA3AF', marginBottom: 8 },
  resultText: { fontSize: 14, color: '#374151', lineHeight: 20 },
});
