import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  StyleSheet,
  ScrollView,
  StatusBar,
  Modal,
} from 'react-native';

// Import SDK from parent (same as Flutter's "path: ../")
import { DataleonConfig } from '../src/core/DataleonConfig';
import { DataleonStatus } from '../src/core/DataleonStatus';
import DataleonFlowScreen from '../src/screens/DataleonFlowScreen';

// Alert polyfill for web
const showAlert = (title, msg) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n${msg}`);
  } else {
    const { Alert } = require('react-native');
    Alert.alert(title, msg);
  }
};

// Error boundary to catch runtime errors
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#DC2626', marginBottom: 12 }}>
            Runtime Error
          </Text>
          <Text style={{ fontSize: 14, color: '#374151' }}>
            {this.state.error.message}
          </Text>
          <Text style={{ fontSize: 12, color: '#9CA3AF', marginTop: 8 }}>
            {this.state.error.stack?.slice(0, 500)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

// ---- Client config — token must come from your backend ----
const config = new DataleonConfig({
  sessionId: 'YOUR_SESSION_ID',
  token: 'YOUR_SESSION_TOKEN',
  //accountTenant: 'YOUR_ACCOUNT_TENANT', // Optional, only if your account has tenants
});

function AppContent() {
  const [lastResult, setLastResult] = useState('No verification started yet');
  const [flowVisible, setFlowVisible] = useState(false);
  const [modalMode, setModalMode] = useState(false);

  const handleResult = (result) => {
    const msg = `Status: ${result.status}${result.error ? `\nError: ${result.error}` : ''}`;
    setLastResult(msg);
    setFlowVisible(false);

    if (result.status === DataleonStatus.finished) {
      showAlert('SDK result', 'Finished');
    } else if (result.status === DataleonStatus.canceled) {
      showAlert('SDK result', 'Canceled');
    } else if (result.status === DataleonStatus.failed) {
      showAlert('SDK result', `Failed: ${result.error ?? ''}`);
    } else if (result.status === DataleonStatus.error) {
      showAlert('SDK result', `Error: ${result.error ?? ''}`);
    }
  };

  // Example 1: Full screen
  const openFullScreen = () => {
    setModalMode(false);
    setFlowVisible(true);
  };

  // Example 2: Modal (bottom sheet style)
  const openModal = () => {
    setModalMode(true);
    setFlowVisible(true);
  };

  // If the SDK flow is active
  if (flowVisible && !modalMode) {
    // Full screen mode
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

      <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <StatusBar barStyle="dark-content" />

      {/* Header card */}
      <View style={styles.card}>
        <Text style={styles.icon}>{'🛡️'}</Text>
        <Text style={styles.heading}>Dataleon SDK Test</Text>
        <Text style={styles.subtitle}>
          This app simulates a client integrating the Dataleon verification SDK.
          Choose how to open the flow:
        </Text>
      </View>

      {/* Example 1: Full screen */}
      <TouchableOpacity style={styles.filledButton} onPress={openFullScreen} activeOpacity={0.8}>
        <Text style={styles.filledButtonIcon}>{'⛶'}</Text>
        <Text style={styles.filledButtonText}>Open Full Screen</Text>
      </TouchableOpacity>

      {/* Example 2: Modal */}
      <TouchableOpacity style={styles.outlinedButton} onPress={openModal} activeOpacity={0.8}>
        <Text style={styles.outlinedButtonIcon}>{'↗'}</Text>
        <Text style={styles.outlinedButtonText}>Open in Modal (Bottom Sheet)</Text>
      </TouchableOpacity>

      {/* Result display */}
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
  // Bottom sheet modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalDismiss: { height: '15%' },
  modalSheet: {
    flex: 1, backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  modalHandle: {
    width: 40, height: 5, borderRadius: 2.5,
    backgroundColor: '#D1D5DB', alignSelf: 'center', marginTop: 10, marginBottom: 4,
  },
  // Header card
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24,
    alignItems: 'center', marginBottom: 24,
  },
  icon: { fontSize: 48, marginBottom: 12 },
  heading: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  // Filled button
  filledButton: {
    flexDirection: 'row', height: 52, backgroundColor: '#1A73E8', borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  filledButtonIcon: { fontSize: 18, color: '#FFF', marginRight: 8 },
  filledButtonText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
  // Outlined button
  outlinedButton: {
    flexDirection: 'row', height: 52, borderRadius: 12, borderWidth: 1.5,
    borderColor: '#1A73E8', alignItems: 'center', justifyContent: 'center',
  },
  outlinedButtonIcon: { fontSize: 18, color: '#1A73E8', marginRight: 8 },
  outlinedButtonText: { fontSize: 15, fontWeight: '600', color: '#1A73E8' },
  // Result card
  resultCard: {
    backgroundColor: '#F3F4F6', borderRadius: 12, padding: 16, marginBottom: 24,
  },
  resultLabel: { fontSize: 13, fontWeight: '600', color: '#1A73E8', marginBottom: 8 },
  resultText: { fontSize: 14, color: '#374151', lineHeight: 20 },

});

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
