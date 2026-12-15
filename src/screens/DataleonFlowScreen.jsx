import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataleonConfig } from '../core/DataleonConfig';
import { DataleonStatus } from '../core/DataleonStatus';
import { DataleonFlowController } from '../flow/DataleonFlowController';
import { DataleonFlowStep } from '../flow/DataleonFlowStep';
import LoadingPage from './LoadingPage';
import WelcomePage from './WelcomePage';
import CameraPermissionPage from './CameraPermissionPage';
import DocumentTypePage from './DocumentTypePage';
import DocumentCountryPage from './DocumentCountryPage';
import CameraCapturePage from './CameraCapturePage';
import ChainedCustomDocumentPage from './ChainedCustomDocumentPage';
import ChainedDocumentIntroPage from './ChainedDocumentIntroPage';
import OutroPage from './OutroPage';
import ErrorPage from './ErrorPage';
import AlreadyProcessedPage from './AlreadyProcessedPage';
import StepScaffold from '../widgets/StepScaffold';
import PrimaryButton from '../widgets/PrimaryButton';
import { resolveCamera } from '../core/CameraResolver';

const DataleonFlowScreen = ({
  config,
  controller: externalController,
  stepBuilders,
  onResult,
  onClose,
  CameraComponent: CameraComponentProp,
}) => {
  // Auto-detect camera: use explicit prop if provided, otherwise resolve automatically
  const CameraComponent = CameraComponentProp ?? resolveCamera();
  const lastReportedStatusRef = useRef(null);
  const [, setRenderKey] = useState(0);
  const animProgress = useRef(new Animated.Value(1)).current;
  const prevStepRef = useRef(null);
  const screenWidth = Dimensions.get('window').width;

  // Create a new controller each time config changes (or on mount)
  const ctrl = useMemo(() => {
    if (externalController) return externalController;
    return new DataleonFlowController({ config });
  }, [config, externalController]);

  const handleChange = useCallback(() => {
    const result = ctrl.result;
    if (result.status === DataleonStatus.idle || result.status === DataleonStatus.started) {
      // Retour en cours de parcours (ex. capture relancée après une erreur) :
      // la prochaine erreur doit être signalée même si c'est la même.
      lastReportedStatusRef.current = null;
    } else if (result.status !== lastReportedStatusRef.current) {
      lastReportedStatusRef.current = result.status;
      onResult?.(result);
    }
    setRenderKey((k) => k + 1);
  }, [ctrl, onResult]);

  useEffect(() => {
    lastReportedStatusRef.current = null;
    ctrl.addListener(handleChange);
    ctrl.start();
    ctrl.fetchConfig();

    return () => {
      ctrl.removeListener(handleChange);
    };
  }, [ctrl, handleChange]);

  // Apply custom font globally for this screen's lifetime.
  // Text.defaultProps.style applies to Text with no explicit style prop.
  // For styled Text components, fontFamily is provided inline via ctrl.customFontFamily.
  const customFont = ctrl.customFontFamily;
  const prevFontDefaultsRef = useRef(null);
  useEffect(() => {
    if (!customFont) return;
    prevFontDefaultsRef.current = Text.defaultProps;
    Text.defaultProps = Object.assign({}, Text.defaultProps, { style: { fontFamily: customFont } });
    return () => {
      Text.defaultProps = prevFontDefaultsRef.current;
      prevFontDefaultsRef.current = null;
    };
  }, [customFont]);

  // Animate on step change — subtle slide + fade
  const step = ctrl.currentStep;
  useEffect(() => {
    if (prevStepRef.current != null && prevStepRef.current !== step) {
      animProgress.setValue(0);
      Animated.timing(animProgress, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
    prevStepRef.current = step;
  }, [step, animProgress]);

  const translateX = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [60, 0],
  });
  const opacity = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const animStyle = {
    opacity,
    transform: [{ translateX }],
  };

  // Render current step
  const customBuilder = stepBuilders?.[step];

  if (customBuilder) {
    return (
      <SafeAreaProvider>
        <Animated.View style={[styles.container, animStyle]}>
          {customBuilder(ctrl, step)}
        </Animated.View>
      </SafeAreaProvider>
    );
  }

  const chainedKey = String(ctrl.activeChainedDocument?.key ?? '');

  const defaultStep = (title, description, cta, onPress) => (
    <StepScaffold
      controller={ctrl}
      title={title}
      description={description}
      bottom={<PrimaryButton label={cta} onPress={onPress} />}
    />
  );

  const renderStep = () => {
    switch (step) {
      case DataleonFlowStep.loading:
        return <LoadingPage controller={ctrl} />;
      case DataleonFlowStep.alreadyProcessed:
        return <AlreadyProcessedPage controller={ctrl} onClose={onClose} />;
      case DataleonFlowStep.error:
        return <ErrorPage controller={ctrl} onClose={onClose} />;
      case DataleonFlowStep.welcome:
        return <WelcomePage controller={ctrl} />;
      case DataleonFlowStep.cameraPermission:
        return <CameraPermissionPage controller={ctrl} />;
      case DataleonFlowStep.documentType:
        return <DocumentTypePage controller={ctrl} />;
      case DataleonFlowStep.documentCountry:
        return <DocumentCountryPage controller={ctrl} />;
      case DataleonFlowStep.document:
        // Clé document + pays : nouvel état de capture (phases, compteurs,
        // session) à chaque document de la chaîne.
        return (
          <CameraCapturePage
            key={`${ctrl.currentDocumentKey ?? 'document'}:${ctrl.documentCountry ?? ''}`}
            controller={ctrl}
            CameraComponent={CameraComponent}
          />
        );
      case DataleonFlowStep.chainedDocumentIntro:
        return <ChainedDocumentIntroPage key={chainedKey} controller={ctrl} />;
      case DataleonFlowStep.chainedCustomDocument:
        // Clé du document actif : l'état est recréé quand il change, pour
        // reproposer les options avant l'envoi ou la caméra.
        return <ChainedCustomDocumentPage key={chainedKey} controller={ctrl} />;
      case DataleonFlowStep.success:
        return <OutroPage controller={ctrl} />;
      case DataleonFlowStep.selfie:
        return defaultStep('Selfie', 'Take a selfie for verification.', 'Continue', () => ctrl.nextStep());
      case DataleonFlowStep.review:
        return defaultStep('Review', 'Review before submitting.', 'Submit', () => ctrl.nextStep());
      case DataleonFlowStep.submitting:
        return defaultStep('Submitting', 'Sending data to the server.', 'Complete', () => ctrl.completeSession());
      default:
        return <LoadingPage controller={ctrl} />;
    }
  };

  return (
    <SafeAreaProvider>
      <Animated.View style={[styles.container, animStyle]}>
        {renderStep()}
      </Animated.View>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default DataleonFlowScreen;
