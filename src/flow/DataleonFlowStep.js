export const DataleonFlowStep = Object.freeze({
  loading: 'loading',
  alreadyProcessed: 'alreadyProcessed',
  error: 'error',
  welcome: 'welcome',
  cameraPermission: 'cameraPermission',
  documentType: 'documentType',
  documentCountry: 'documentCountry',
  document: 'document',
  selfie: 'selfie',
  review: 'review',
  submitting: 'submitting',
  success: 'success',
});

export const DEFAULT_FLOW_STEPS = [
  DataleonFlowStep.loading,
  DataleonFlowStep.alreadyProcessed,
  DataleonFlowStep.error,
  DataleonFlowStep.welcome,
  DataleonFlowStep.cameraPermission,
  DataleonFlowStep.documentType,
  DataleonFlowStep.documentCountry,
  DataleonFlowStep.document,
  DataleonFlowStep.selfie,
  DataleonFlowStep.review,
  DataleonFlowStep.submitting,
  DataleonFlowStep.success,
];
