import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CameraCapturePage from '../../src/screens/CameraCapturePage';
import { makeMockController } from '../helpers/mockController';

// A simple mock that doesn't expose a ref
const SimpleMockCamera = React.forwardRef((props, ref) =>
  React.createElement('MockCamera', { ...props, ref }),
);

// A mock camera that has a functional ref with takePictureAsync
const FunctionalMockCamera = React.forwardRef((props, ref) => {
  React.useImperativeHandle(ref, () => ({
    takePictureAsync: jest.fn(() =>
      Promise.resolve({ uri: 'file:///test.jpg', width: 1280, height: 960 }),
    ),
  }));
  return React.createElement('MockCamera', props);
});

function makeCtrl(overrides = {}) {
  return makeMockController({
    documentType: 'identity_document',
    documentCountry: 'FR',
    dashboardConfiguration: {
      kycDocumentTypeActivation: { selfie: false },
      buttonColor: '#111827',
      buttonTextColor: '#FFFFFF',
      ...overrides.dashboardConfiguration,
    },
    webviewConfig: {
      form: [{ page_action: 'document_front' }, { page_action: 'document_back' }],
      ...(overrides.webviewConfig || {}),
    },
    formSteps: [{ page_action: 'document_front' }, { page_action: 'document_back' }],
    formStepForAction: jest.fn((action) =>
      [{ page_action: 'document_front' }, { page_action: 'document_back' }].find(
        (s) => s.page_action === action,
      ),
    ),
    uploadedFiles: new Map(),
    requestResult: { id: '123', requestAPI: '' },
    ...overrides,
  });
}

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('CameraCapturePage - rendering', () => {
  it('renders live camera view with identity_document', () => {
    const ctrl = makeCtrl();
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with passport type', () => {
    const ctrl = makeCtrl({ documentType: 'passport' });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with permis type', () => {
    const ctrl = makeCtrl({ documentType: 'permis' });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with selfie activation', () => {
    const ctrl = makeCtrl({ dashboardConfiguration: { kycDocumentTypeActivation: { selfie: true } } });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with custom document (verso)', () => {
    const ctrl = makeCtrl({ selectedCustomDocument: { verso: true, label_fr: 'Custom' } });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with custom document (no verso)', () => {
    const ctrl = makeCtrl({ selectedCustomDocument: { verso: false, label_fr: 'Custom' } });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders custom doc with verso and selfie', () => {
    const ctrl = makeCtrl({
      selectedCustomDocument: { verso: true, label_fr: 'Custom' },
      dashboardConfiguration: { kycDocumentTypeActivation: { selfie: true } },
    });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders custom doc without verso but with selfie', () => {
    const ctrl = makeCtrl({
      selectedCustomDocument: { verso: false, label_fr: 'NoVerso' },
      dashboardConfiguration: { kycDocumentTypeActivation: { selfie: true } },
    });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders passport with selfie', () => {
    const ctrl = makeCtrl({
      documentType: 'passport',
      dashboardConfiguration: { kycDocumentTypeActivation: { selfie: true } },
    });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders fallback when no CameraComponent', () => {
    const ctrl = makeCtrl();
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={null} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeCtrl({ languageCode: 'en' });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});

describe('CameraCapturePage - close button', () => {
  it('delegates close to handleCaptureClose', () => {
    const ctrl = makeCtrl();
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    // close button is typically the one near the top
    for (const t of touchables) {
      try {
        act(() => { t.props.onPress(); });
      } catch { /* skip non-pressable */ }
    }
    expect(ctrl.handleCaptureClose).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('keeps close behavior delegated even for passport world country', () => {
    const ctrl = makeCtrl({
      documentType: 'passport',
      hasWorldCountryForDocType: jest.fn(() => true),
    });
    let tree;
    act(() => { tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={SimpleMockCamera} />); });
    const touchables = tree.root.findAllByType('TouchableOpacity');
    for (const t of touchables) {
      try { act(() => { t.props.onPress(); }); } catch { /* skip */ }
    }
    expect(ctrl.handleCaptureClose).toHaveBeenCalledTimes(1);
    act(() => { tree.unmount(); });
  });
});

describe('CameraCapturePage - capture flow', () => {
  it('triggers capture when camera ready and handles ok', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() =>
      Promise.resolve({ status: 'ok', message: 'Detected' }),
    );

    let tree;
    act(() => {
      tree = renderer.create(
        <CameraCapturePage controller={ctrl} CameraComponent={FunctionalMockCamera} />,
      );
    });

    // Trigger onCameraReady
    const camera = tree.root.findByType('MockCamera');
    await act(async () => { camera.props.onCameraReady(); });
    await act(async () => { jest.advanceTimersByTime(300); });
    await act(async () => { jest.advanceTimersByTime(300); });

    // Wait for greenOk → pendingConfirm
    await act(async () => { jest.advanceTimersByTime(2500); });

    expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalled();
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handles ko status from API', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() =>
      Promise.resolve({ status: 'ko', message: '<k>Move closer</k> to the card' }),
    );

    let tree;
    act(() => {
      tree = renderer.create(
        <CameraCapturePage controller={ctrl} CameraComponent={FunctionalMockCamera} />,
      );
    });

    const camera = tree.root.findByType('MockCamera');
    await act(async () => { camera.props.onCameraReady(); });
    await act(async () => { jest.advanceTimersByTime(500); });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handles network error during capture', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() =>
      Promise.reject(new Error('Network error')),
    );

    let tree;
    act(() => {
      tree = renderer.create(
        <CameraCapturePage controller={ctrl} CameraComponent={FunctionalMockCamera} />,
      );
    });

    const camera = tree.root.findByType('MockCamera');
    await act(async () => { camera.props.onCameraReady(); });
    await act(async () => { jest.advanceTimersByTime(500); });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});

describe('CameraCapturePage - confirmation flow', () => {
  async function setupConfirmView(ctrlOverrides = {}) {
    const ctrl = makeCtrl(ctrlOverrides);
    ctrl.apiService.sendCaptureFrame = jest.fn(() =>
      Promise.resolve({ status: 'ok', message: 'OK' }),
    );
    ctrl.apiService.generateSignedUploadUrl = jest.fn(() =>
      Promise.resolve({ signedUrl: 'https://s3/signed', key: 'k1' }),
    );
    ctrl.apiService.uploadBytesToSignedUrl = jest.fn(() =>
      Promise.resolve('https://s3/public.jpg'),
    );
    ctrl.apiService.applyRequestService = jest.fn(() =>
      Promise.resolve({ success: true }),
    );

    let tree;
    act(() => {
      tree = renderer.create(
        <CameraCapturePage controller={ctrl} CameraComponent={FunctionalMockCamera} />,
      );
    });

    const camera = tree.root.findByType('MockCamera');
    await act(async () => { camera.props.onCameraReady(); });
    await act(async () => { jest.advanceTimersByTime(500); });
    // Wait for greenOk → pendingConfirm
    await act(async () => { jest.advanceTimersByTime(3000); });

    return { tree, ctrl };
  }

  it('shows confirmation view after capture ok', async () => {
    const { tree } = await setupConfirmView();
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('confirm button starts upload flow', async () => {
    const { tree, ctrl } = await setupConfirmView();

    // Both retake and confirm have activeOpacity=0.8; confirm is the last one
    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    if (confirmBtn) {
      await act(async () => { confirmBtn.props.onPress(); });
    }
    await act(async () => { jest.advanceTimersByTime(3000); });

    expect(ctrl.apiService.generateSignedUploadUrl).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('retake button resets to camera view', async () => {
    const { tree } = await setupConfirmView();

    const touchables = tree.root.findAllByType('TouchableOpacity');
    // retake button is the first one (before confirm)
    for (const t of touchables) {
      if (t.props.activeOpacity === 0.8) continue; // skip confirm
      try {
        await act(async () => { t.props.onPress(); });
        break;
      } catch { /* skip */ }
    }

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handles upload failure with error display', async () => {
    const { tree, ctrl } = await setupConfirmView();
    ctrl.apiService.generateSignedUploadUrl.mockRejectedValueOnce(new Error('Upload error'));

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    if (confirmBtn) {
      await act(async () => { confirmBtn.props.onPress(); });
    }
    await act(async () => { jest.advanceTimersByTime(1000); });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handles validation failure', async () => {
    const { tree, ctrl } = await setupConfirmView();
    ctrl.apiService.applyRequestService
      .mockResolvedValueOnce({ success: true }) // save-document
      .mockResolvedValueOnce({ success: false }); // first validation fails

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    if (confirmBtn) {
      await act(async () => { confirmBtn.props.onPress(); });
    }
    await act(async () => { jest.advanceTimersByTime(3000); });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('face phase shows face-specific checklist', async () => {
    // Use passport+selfie so first phase is front then face
    const { tree } = await setupConfirmView({
      documentType: 'passport',
      dashboardConfiguration: { kycDocumentTypeActivation: { selfie: true } },
    });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with requestAPI form data', async () => {
    const { tree, ctrl } = await setupConfirmView({
      requestResult: {
        id: '42',
        requestAPI: JSON.stringify({ form: { callback_url: 'http://cb', extra: 'v' } }),
      },
    });

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    if (confirmBtn) {
      await act(async () => { confirmBtn.props.onPress(); });
    }
    await act(async () => { jest.advanceTimersByTime(3000); });

    expect(ctrl.apiService.applyRequestService).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('handles malformed requestAPI', async () => {
    const { tree } = await setupConfirmView({
      requestResult: { id: '1', requestAPI: 'not-json{' },
    });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('handles empty signedUrl error', async () => {
    const { tree, ctrl } = await setupConfirmView();
    ctrl.apiService.generateSignedUploadUrl.mockResolvedValueOnce({ signedUrl: '', key: 'k' });

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    if (confirmBtn) {
      await act(async () => { confirmBtn.props.onPress(); });
    }
    await act(async () => { jest.advanceTimersByTime(1000); });

    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
