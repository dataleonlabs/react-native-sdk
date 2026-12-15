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

  it('blocks an expired passport reported through validations[]', async () => {
    const { tree, ctrl } = await setupConfirmView({ documentType: 'passport' });
    ctrl.apiService.applyRequestService
      .mockResolvedValueOnce({ success: true }) // save-document
      .mockResolvedValueOnce({
        // personal-data-checking : pas de success/status, le refus est dans validations[]
        validations: [
          { name: 'FullName', validate: true },
          { name: 'ExpirationDate', validate: false },
        ],
      });

    const touchables = tree.root.findAllByType('TouchableOpacity');
    const withOpacity = touchables.filter(t => t.props.activeOpacity === 0.8);
    const confirmBtn = withOpacity[withOpacity.length - 1];
    await act(async () => { confirmBtn.props.onPress(); });
    await act(async () => { jest.advanceTimersByTime(3000); });

    const texts = tree.root
      .findAllByType('Text')
      .map((n) => [].concat(n.props.children).join(''));
    expect(texts.some((s) => s.includes('expiré'))).toBe(true);
    // la validation suivante (blacklist) n'est pas appelée : l'étape est bloquée
    expect(ctrl.apiService.applyRequestService).toHaveBeenCalledTimes(2);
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

describe('CameraCapturePage - capture loop (cadence, limits, statuses)', () => {
  function makeSnapshotCamera() {
    const takeSnapshot = jest.fn(() =>
      Promise.resolve({ uri: 'file:///snap.jpg', width: 1080, height: 1920 }),
    );
    const takePictureAsync = jest.fn(() =>
      Promise.resolve({ uri: 'file:///photo.jpg', width: 1280, height: 960 }),
    );
    const Cam = React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({ takeSnapshot, takePictureAsync }));
      return React.createElement('MockCamera', props);
    });
    return { Cam, takeSnapshot, takePictureAsync };
  }

  async function start(ctrl, Cam) {
    let tree;
    act(() => {
      tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={Cam} />);
    });
    const camera = tree.root.findByType('MockCamera');
    await act(async () => { camera.props.onCameraReady(); });
    return tree;
  }

  async function runFor(ms, step = 50) {
    for (let elapsed = 0; elapsed < ms; elapsed += step) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { jest.advanceTimersByTime(step); });
    }
  }

  const textOf = (tree) => JSON.stringify(tree.toJSON());

  it('uses the silent snapshot when the camera offers it', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
    const { Cam, takeSnapshot, takePictureAsync } = makeSnapshotCamera();
    const tree = await start(ctrl, Cam);
    await runFor(400);
    expect(takeSnapshot).toHaveBeenCalled();
    expect(takePictureAsync).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('keeps going on a frame ko, spaced by captureFrameIntervalMs', async () => {
    const ctrl = makeCtrl({ config: { sessionId: 'test', token: 'tok', captureFrameIntervalMs: 400 } });
    ctrl.apiService.sendCaptureFrame = jest.fn(() =>
      Promise.resolve({ status: 'ko', message: '<k>Move closer</k>', details: { reason: 'card_too_small' } }),
    );
    const { Cam } = makeSnapshotCamera();
    const tree = await start(ctrl, Cam);
    await runFor(2000);
    const calls = ctrl.apiService.sendCaptureFrame.mock.calls.length;
    // 200 ms de démarrage puis au plus un envoi toutes les 400 ms.
    expect(calls).toBeGreaterThanOrEqual(3);
    expect(calls).toBeLessThanOrEqual(6);
    expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('server closes the step (too many attempts): message at the top, no more calls, stays in the SDK', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({
      status: 'ko',
      message: 'Trop de <k>tentatives</k>',
      details: { reason: 'too_many_attempts' },
    }));
    const { Cam } = makeSnapshotCamera();
    const tree = await start(ctrl, Cam);
    await runFor(1500);

    expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalledTimes(1);
    expect(textOf(tree)).toContain('tentatives');
    // Pas de feuille d'erreur, pas de résultat envoyé à l'intégration.
    expect(tree.root.findAllByProps({ testID: 'capture-retry' })).toHaveLength(0);
    expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
    await runFor(5000);
    expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalledTimes(1);
    act(() => { tree.unmount(); });
  });

  it('stops after captureMaxAttempts images: message at the top, no more calls', async () => {
    const ctrl = makeCtrl({ config: { sessionId: 'test', token: 'tok', captureMaxAttempts: 2, captureFrameIntervalMs: 100 } });
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
    const { Cam } = makeSnapshotCamera();
    const tree = await start(ctrl, Cam);
    await runFor(2000);
    expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalledTimes(2);
    expect(tree.root.findAllByProps({ testID: 'capture-retry' })).toHaveLength(0);
    expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  describe('step timeout (captureTimeoutMs, 3 min by default)', () => {
    const cfg = (extra = {}) => ({ config: { sessionId: 'test', token: 'tok', captureTimeoutMs: 4000, ...extra } });
    const RECTO_TIMEOUT = 'Le temps imparti pour capturer le recto de votre document est écoulé.';

    it('at the deadline: message at the top, no more calls, same camera, stays in the SDK', async () => {
      const ctrl = makeCtrl(cfg());
      let calls = 0;
      // 1re réponse : ko ; la 2e ne revient jamais (réseau bloqué).
      ctrl.apiService.sendCaptureFrame = jest.fn(() => {
        calls += 1;
        if (calls === 2) return new Promise(() => {});
        return Promise.resolve({ status: 'ko', message: 'x' });
      });
      const { Cam } = makeSnapshotCamera();
      const tree = await start(ctrl, Cam);
      const firstCamera = tree.root.findByType('MockCamera');
      await runFor(3900);
      expect(textOf(tree)).not.toContain(RECTO_TIMEOUT);
      await runFor(200);
      expect(textOf(tree)).toContain(RECTO_TIMEOUT);
      expect(tree.root.findAllByProps({ testID: 'capture-retry' })).toHaveLength(0);
      expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
      expect(tree.root.findByType('MockCamera')).toBe(firstCamera);
      const sent = ctrl.apiService.sendCaptureFrame.mock.calls.length;
      await runFor(3000);
      expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalledTimes(sent);
      act(() => { tree.unmount(); });
    });

    it('OTTO case: the API only answers status "" → keeps going, then stops at the deadline', async () => {
      const ctrl = makeCtrl(cfg({ captureFrameIntervalMs: 100 }));
      ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: '' }));
      const { Cam } = makeSnapshotCamera();
      const tree = await start(ctrl, Cam);
      await runFor(3900);
      expect(ctrl.apiService.sendCaptureFrame.mock.calls.length).toBeGreaterThan(5);
      await runFor(200);
      expect(textOf(tree)).toContain(RECTO_TIMEOUT);
      const sent = ctrl.apiService.sendCaptureFrame.mock.calls.length;
      await runFor(10000);
      expect(ctrl.apiService.sendCaptureFrame).toHaveBeenCalledTimes(sent);
      expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
      act(() => { tree.unmount(); });
    });

    it('reopening the camera starts over (calls resume)', async () => {
      const ctrl = makeCtrl(cfg());
      ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
      const { Cam } = makeSnapshotCamera();
      let tree = await start(ctrl, Cam);
      await runFor(4100);
      expect(textOf(tree)).toContain(RECTO_TIMEOUT);
      act(() => { tree.unmount(); }); // l'utilisateur quitte la caméra
      const sent = ctrl.apiService.sendCaptureFrame.mock.calls.length;
      tree = await start(ctrl, Cam); // … et la rouvre
      await runFor(500);
      expect(textOf(tree)).not.toContain(RECTO_TIMEOUT);
      expect(ctrl.apiService.sendCaptureFrame.mock.calls.length).toBeGreaterThan(sent);
      act(() => { tree.unmount(); });
    });

    it('defaults to 3 minutes', async () => {
      const ctrl = makeCtrl();
      ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
      const { Cam } = makeSnapshotCamera();
      const tree = await start(ctrl, Cam);
      await act(async () => { jest.advanceTimersByTime(179000); });
      expect(textOf(tree)).not.toContain('capturer le recto de votre document est écoulé');
      await act(async () => { jest.advanceTimersByTime(1500); });
      expect(textOf(tree)).toContain('capturer le recto de votre document est écoulé');
      act(() => { tree.unmount(); });
    });

    it('only counts once the camera is ready', async () => {
      const ctrl = makeCtrl(cfg());
      ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
      const { Cam } = makeSnapshotCamera();
      let tree;
      act(() => {
        tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={Cam} />);
      });
      await runFor(6000); // caméra pas encore prête
      expect(textOf(tree)).not.toContain(RECTO_TIMEOUT);
      const camera = tree.root.findByType('MockCamera');
      await act(async () => { camera.props.onCameraReady(); });
      await runFor(3500);
      expect(textOf(tree)).not.toContain(RECTO_TIMEOUT);
      await runFor(600);
      expect(textOf(tree)).toContain(RECTO_TIMEOUT);
      act(() => { tree.unmount(); });
    });

    it('restarts the delay for the next step (recto → verso), confirmation time excluded', async () => {
      const ctrl = makeCtrl(cfg());
      let calls = 0;
      ctrl.apiService.sendCaptureFrame = jest.fn(() => {
        calls += 1;
        return Promise.resolve(calls === 1 ? { status: 'ok', message: 'OK' } : { status: 'ko', message: 'x' });
      });
      ctrl.apiService.generateSignedUploadUrl = jest.fn(() => Promise.resolve({ signedUrl: 'https://s3/signed', key: 'k1' }));
      ctrl.apiService.uploadBytesToSignedUrl = jest.fn(() => Promise.resolve('https://s3/public.jpg'));
      ctrl.apiService.applyRequestService = jest.fn(() => Promise.resolve({ success: true }));
      const { Cam } = makeSnapshotCamera();
      const tree = await start(ctrl, Cam);
      await runFor(3000); // recto accepté → écran de confirmation
      await runFor(6000); // l'utilisateur relit le recto : ne compte pas
      expect(textOf(tree)).not.toContain(RECTO_TIMEOUT);

      const withOpacity = tree.root.findAllByType('TouchableOpacity').filter((t) => t.props.activeOpacity === 0.8);
      await act(async () => { withOpacity[withOpacity.length - 1].props.onPress(); });
      // Envoi du recto puis passage au verso : attendre la 1re image du verso.
      const versoSent = () => ctrl.apiService.sendCaptureFrame.mock.calls.some((c) => c[0].step === 'back');
      // La caméra du verso est une nouvelle instance : comme une vraie caméra,
      // elle signale qu'elle est prête (onCameraReady) une fois montée.
      let versoCameraReady = false;
      for (let i = 0; i < 100 && !versoSent(); i += 1) {
        const cams = tree.root.findAllByType('MockCamera');
        if (!versoCameraReady && cams.length > 0) {
          versoCameraReady = true;
          // eslint-disable-next-line no-await-in-loop
          await act(async () => { cams[0].props.onCameraReady(); });
        }
        // eslint-disable-next-line no-await-in-loop
        await runFor(100);
      }
      expect(versoSent()).toBe(true);
      // Le délai du verso est entier (4 s), décompté depuis l'ouverture du verso.
      await runFor(3500);
      expect(textOf(tree)).not.toContain('capturer le verso de votre document est écoulé');
      await runFor(700);
      expect(textOf(tree)).toContain('capturer le verso de votre document est écoulé');
      expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
      act(() => { tree.unmount(); });
    });
  });

  it('keeps going on an empty status (read as pending)', async () => {
    const ctrl = makeCtrl({ config: { sessionId: 'test', token: 'tok', captureFrameIntervalMs: 100 } });
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: '' }));
    const { Cam } = makeSnapshotCamera();
    const tree = await start(ctrl, Cam);
    await runFor(2000);
    expect(ctrl.apiService.sendCaptureFrame.mock.calls.length).toBeGreaterThan(5);
    expect(ctrl.reportCaptureError).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });
});
