// Parité avec le SDK Flutter 2.0.13 / la webview : champs des captures,
// feuille d'erreur de confirmation, nom du document et documents carte.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CameraCapturePage, { captureDocName, isCardDocument } from '../../src/screens/CameraCapturePage';
import { t } from '../../src/i18n/localizations';
import { makeMockController } from '../helpers/mockController';

function makeCtrl(overrides = {}) {
  return makeMockController({
    documentType: 'passport',
    documentCountry: 'fr',
    dashboardConfiguration: { kycDocumentTypeActivation: { selfie: false } },
    requestResult: { id: 'req-1', requestAPI: '' },
    captureRequestFields: { request_id: 'req-1', account_id: 'acc-1', workspace_id: 'ws-1', mode: 'advanced' },
    ...overrides,
  });
}

function makeCamera() {
  const takeSnapshot = jest.fn(() => Promise.resolve({ uri: 'file:///snap.jpg', width: 1080, height: 1920 }));
  const Cam = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ takeSnapshot }));
    return React.createElement('MockCamera', props);
  });
  return Cam;
}

async function start(ctrl) {
  let tree;
  act(() => {
    tree = renderer.create(<CameraCapturePage controller={ctrl} CameraComponent={makeCamera()} />);
  });
  await act(async () => { tree.root.findByType('MockCamera').props.onCameraReady(); });
  return tree;
}

async function runFor(ms, step = 50) {
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { jest.advanceTimersByTime(step); });
  }
}

const textOf = (tree) => JSON.stringify(tree.toJSON());

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('capture frame payload', () => {
  it('sends enabled_document_capture and the request identity fields', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
    const tree = await start(ctrl);
    await runFor(400);
    const payload = ctrl.apiService.sendCaptureFrame.mock.calls[0][0];
    expect(payload).toMatchObject({
      step: 'front',
      document_type: 'passport',
      document_country: 'FR',
      enabled_document_capture: false,
      request_id: 'req-1',
      account_id: 'acc-1',
      workspace_id: 'ws-1',
      mode: 'advanced',
    });
    act(() => { tree.unmount(); });
  });

  it('enables document capture for custom card documents', async () => {
    const ctrl = makeCtrl({
      documentType: 'card',
      selectedCustomDocument: { key: 'card', isCardDocument: 'yes' },
    });
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ko', message: 'x' }));
    const tree = await start(ctrl);
    await runFor(400);
    expect(ctrl.apiService.sendCaptureFrame.mock.calls[0][0].enabled_document_capture).toBe(true);
    act(() => { tree.unmount(); });
  });
});

describe('confirmation', () => {
  function confirmCtrl(validationResponse, extra = {}) {
    const ctrl = makeCtrl(extra);
    ctrl.apiService.sendCaptureFrame = jest.fn(() => Promise.resolve({ status: 'ok' }));
    ctrl.apiService.generateSignedUploadUrl = jest.fn(() => Promise.resolve({ signedUrl: 'https://s3/x?Expires=1', key: 'k' }));
    ctrl.apiService.uploadBytesToSignedUrl = jest.fn(() => Promise.resolve('https://s3/x'));
    ctrl.apiService.applyRequestService = jest.fn(({ path }) => (
      path.includes('personal-data-checking') ? Promise.resolve(validationResponse) : Promise.resolve({})
    ));
    return ctrl;
  }

  async function acceptAndConfirm(ctrl) {
    const tree = await start(ctrl);
    await runFor(400);
    // Contour vert 1,5 s puis confirmation.
    await runFor(1500);
    const confirm = tree.root.findAllByType('TouchableOpacity').find((n) => n.findAllByType('Text')
      .some((txt) => txt.props.children === t('fr', 'cameraCapture.confirm')));
    await act(async () => { confirm.props.onPress(); });
    await runFor(100);
    return tree;
  }

  it('shows the white error sheet on a blocking validation and lets the user retake', async () => {
    const ctrl = confirmCtrl({ validations: [{ name: 'ExpirationDate', validate: false }] });
    const tree = await acceptAndConfirm(ctrl);

    expect(textOf(tree)).toContain(t('fr', 'validations.personalDataErrors.expired'));
    const retake = tree.root.findByProps({ testID: 'confirm-retake' });
    await act(async () => { retake.props.onPress(); });
    expect(tree.root.findAllByProps({ testID: 'confirm-retake' })).toHaveLength(0);
    // De retour en capture.
    expect(tree.root.findAllByType('MockCamera').length).toBeGreaterThan(0);
    act(() => { tree.unmount(); });
  });

  it('sends enable_card_detect with the save-document payload', async () => {
    const ctrl = confirmCtrl({ validations: [] });
    const tree = await acceptAndConfirm(ctrl);
    const save = ctrl.apiService.applyRequestService.mock.calls.find(([arg]) => arg.path.includes('save-document'));
    expect(save[0].data.enable_card_detect).toBe('false');
    act(() => { tree.unmount(); });
  });

  describe('custom documents (webview: other-documents instead of save-document)', () => {
    function customCtrl(otherDocumentsResponse, customDoc = { key: 'kbis' }) {
      const ctrl = confirmCtrl({ validations: [] }, {
        documentType: 'kbis',
        selectedCustomDocument: customDoc,
      });
      ctrl.apiService.applyRequestService = jest.fn(({ path }) => (
        path.includes('other-documents') ? Promise.resolve(otherDocumentsResponse) : Promise.resolve({})
      ));
      return ctrl;
    }
    const paths = (ctrl) => ctrl.apiService.applyRequestService.mock.calls.map(([arg]) => arg.path);

    it('calls other-documents (with language), never save-document, and drops personal-data-checking', async () => {
      const ctrl = customCtrl({ checks: [{ name: 'file_type', validate: true }] });
      const tree = await acceptAndConfirm(ctrl);
      await runFor(1000);
      const other = ctrl.apiService.applyRequestService.mock.calls.find(([arg]) => arg.path.includes('other-documents'));
      expect(other).toBeTruthy();
      expect(other[0].data.language).toBe('fr');
      expect(other[0].data.filename).toMatch(/-custom-front\.jpg$/);
      expect(paths(ctrl).some((p) => p.includes('save-document'))).toBe(false);
      expect(paths(ctrl).some((p) => p.includes('personal-data-checking'))).toBe(false);
      act(() => { tree.unmount(); });
    });

    it('shows the translated message of the first refused check', async () => {
      const ctrl = customCtrl({ checks: [{ name: 'file_max_size', validate: false, message: 'too big' }] });
      const tree = await acceptAndConfirm(ctrl);
      expect(textOf(tree)).toContain(t('fr', 'otherDocumentChecks.file_max_size'));
      expect(tree.root.findAllByProps({ testID: 'confirm-retake' }).length).toBeGreaterThan(0);
      act(() => { tree.unmount(); });
    });

    it('does not block an optional chained document (required: false)', async () => {
      const ctrl = customCtrl({ checks: [{ name: 'x', validate: false, message: 'nope' }] });
      ctrl.activeChainedDocument = { key: 'kbis', required: false };
      const tree = await acceptAndConfirm(ctrl);
      expect(tree.root.findAllByProps({ testID: 'confirm-retake' })).toHaveLength(0);
      act(() => { tree.unmount(); });
    });
  });

  it('passes the selected chained option id when the document completes', async () => {
    const ctrl = confirmCtrl({ validations: [] }, { selectedChainedDocumentOption: { id: 7, label: 'Option' } });
    const tree = await acceptAndConfirm(ctrl);
    await runFor(1000);
    expect(ctrl.completeCurrentDocumentAndContinue).toHaveBeenCalledWith({ completedSelectedOptionId: '7' });
    expect(ctrl.goToStep).toHaveBeenCalledWith('success');
    act(() => { tree.unmount(); });
  });
});

describe('isCardDocument', () => {
  it.each([
    [{ isCardDocument: true }, true],
    [{ isCardDocument: 1 }, true],
    [{ isCardDocument: ' On ' }, true],
    [{ isCardDocument: 'no' }, false],
    [{}, false],
    [undefined, false],
  ])('%j → %s', (doc, expected) => {
    expect(isCardDocument(doc)).toBe(expected);
  });
});

describe('captureDocName', () => {
  const tr = (lang) => (key) => t(lang, key);

  it('prefers the chained option label', () => {
    const ctrl = makeCtrl({ selectedChainedDocumentOption: { label: ' Option A ' } });
    expect(captureDocName(ctrl, tr('fr'), 'fr')).toBe('Option A');
  });

  it('translates documentListType.<key> for custom documents', () => {
    const ctrl = makeCtrl({ selectedCustomDocument: { key: 'kbis' } });
    expect(captureDocName(ctrl, tr('fr'), 'fr')).toBe(t('fr', 'documentListType.kbis'));
  });

  it('uses the properties_validators display name in the current language', () => {
    const ctrl = makeCtrl({
      selectedCustomDocument: { key: 'custom_x', displayNameFR: 'Doc custom' },
      requestConfig: { properties_validators: [{ key: 'custom_x', displayNameFR: 'Justificatif X', displayNameEN: 'Proof X' }] },
    });
    expect(captureDocName(ctrl, tr('fr'), 'fr')).toBe('Justificatif X');
    expect(captureDocName(ctrl, tr('en'), 'en')).toBe('Proof X');
  });

  it('falls back to name, then key', () => {
    expect(captureDocName(makeCtrl({ selectedCustomDocument: { key: 'custom_y', name: 'Named' } }), tr('fr'), 'fr')).toBe('Named');
    expect(captureDocName(makeCtrl({ selectedCustomDocument: { key: 'custom_z' } }), tr('fr'), 'fr')).toBe('custom_z');
  });

  it('uses the standard name for built-in document types', () => {
    const ctrl = makeCtrl({ documentType: 'passport' });
    expect(captureDocName(ctrl, tr('fr'), 'fr')).toBe(t('fr', 'cameraCapture.docName_passport'));
  });
});
