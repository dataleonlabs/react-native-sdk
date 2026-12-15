// Parité avec le SDK Flutter 2.0.13 : documents chaînés envoyés uniquement à
// other-documents, document facultatif, retour et nom d'objet généré.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import ChainedCustomDocumentPage, {
  contentTypeForExtension,
  fileExtension,
  otherDocumentsFailure,
} from '../../src/screens/ChainedCustomDocumentPage';
import { makeMockController } from '../helpers/mockController';

// @react-native-documents/picker : pick() renvoie un tableau.
const mockPickSingle = jest.fn();
const mockPick = jest.fn(async (...args) => [await mockPickSingle(...args)]);
jest.mock('@react-native-documents/picker', () => ({
  pick: (...args) => mockPick(...args),
  isErrorWithCode: (e) => typeof e?.code === 'string',
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  types: { images: 'image/*', pdf: 'application/pdf' },
}));

function makeCtrl(document = {}, extra = {}) {
  const ctrl = makeMockController({
    documentType: 'avis_imposition',
    documentCountry: 'FR',
    requestResult: { id: 'req-1', requestAPI: JSON.stringify({ form: { callback_url: 'https://cb', foo: 'bar' } }) },
    activeChainedDocument: { key: 'custom_tax', uploadEnabled: true, ...document },
    selectedChainedDocumentOption: undefined,
    ...extra,
  });
  ctrl.apiService.generateSignedUploadUrl = jest.fn(() => Promise.resolve({ signedUrl: 'https://s3/obj?Expires=1', key: 'obj-key' }));
  ctrl.apiService.uploadBytesToSignedUrl = jest.fn(() => Promise.resolve('https://s3/obj'));
  ctrl.apiService.applyRequestService = jest.fn(() => Promise.resolve({}));
  return ctrl;
}

function render(ctrl) {
  let tree;
  act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
  return tree;
}

const allText = (tree) => tree.root.findAll((n) => n.type === 'Text')
  .map((n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join(''))
  .join(' | ');

async function upload(tree) {
  const surface = tree.root.findByProps({ testID: 'chained-upload-surface' });
  await act(async () => { await surface.props.onPress(); });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockPickSingle.mockReset();
  mockPickSingle.mockResolvedValue({ uri: 'file:///scan.PDF', name: '../../evil name.PDF', type: 'application/pdf', size: 2048 });
});
afterEach(() => { jest.useRealTimers(); });

describe('upload', () => {
  it('saves only through other-documents, with the full payload and headers', async () => {
    const ctrl = makeCtrl({ isCardDocument: true });
    const tree = render(ctrl);
    await upload(tree);

    const paths = ctrl.apiService.applyRequestService.mock.calls.map(([arg]) => arg.path);
    expect(paths).toEqual(['/individuals/test/verifications/other-documents']);

    const [{ data, headers }] = ctrl.apiService.applyRequestService.mock.calls[0];
    expect(data).toMatchObject({
      document_type: 'custom_tax',
      document_subtype: 'avis_imposition',
      language: 'fr',
      enable_card_detect: 'true',
      save_only_response: 'true',
      request_type: 'webview',
      task_id: 'req-1',
      request_follow_id: 'req-1',
      callback_url_rt: 'https://cb',
      foo: 'bar',
      page_face: 'recto',
    });
    expect(data).not.toHaveProperty('callback_url');
    expect(data.url).toMatch(/^https:\/\/s3\/obj\?filename=\d+-custom-upload\.pdf$/);
    expect(headers['X-Custom-Document']).toBe('true');
    expect(headers['X-Session-ID']).toEqual(expect.any(String));

    // Nom d'objet généré, jamais celui choisi par l'utilisateur.
    const [{ objectName, contentType }] = ctrl.apiService.generateSignedUploadUrl.mock.calls[0];
    expect(objectName).toMatch(/^\d+-custom-upload\.pdf$/);
    expect(contentType).toBe('application/pdf');

    expect(ctrl.saveUploadedFile).toHaveBeenCalledWith(expect.objectContaining({ phase: 'front', key: 'obj-key' }));
    expect(ctrl.goToStep).toHaveBeenCalledWith('success');
    act(() => { tree.unmount(); });
  });

  it('blocks on a refused other-documents check and shows its message', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.applyRequestService.mockResolvedValue({
      checks: [{ validate: true }, { validate: false, message: 'Document illisible' }],
    });
    const tree = render(ctrl);
    await upload(tree);
    expect(allText(tree)).toContain('Document illisible');
    expect(ctrl.saveUploadedFile).not.toHaveBeenCalled();
    expect(ctrl.goToStep).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('shows an upload error when other-documents fails', async () => {
    const ctrl = makeCtrl();
    ctrl.apiService.applyRequestService.mockRejectedValue(new Error('boom'));
    const tree = render(ctrl);
    await upload(tree);
    expect(allText(tree)).toContain('Le document n\'a pas pu etre televerse');
    expect(ctrl.goToStep).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('ignores a cancelled picker', async () => {
    mockPickSingle.mockRejectedValue({ code: 'OPERATION_CANCELED' });
    const ctrl = makeCtrl();
    const tree = render(ctrl);
    await upload(tree);
    expect(ctrl.apiService.generateSignedUploadUrl).not.toHaveBeenCalled();
    expect(allText(tree)).not.toContain('Erreur de televersement');
    act(() => { tree.unmount(); });
  });

  it('opens the picker for images and PDF, single selection', async () => {
    const ctrl = makeCtrl();
    const tree = render(ctrl);
    await upload(tree);
    expect(mockPick).toHaveBeenCalledWith({ type: ['image/*', 'application/pdf'], allowMultiSelection: false });
    act(() => { tree.unmount(); });
  });

  it('passes the selected option id when continuing', async () => {
    const ctrl = makeCtrl(
      { proposedOptions: [{ id: 3, label: 'Avis', internalName: 'avis_imposition' }] },
      { selectedChainedDocumentOption: { id: 3, label: 'Avis', internalName: 'avis_imposition' } },
    );
    ctrl.completeCurrentDocumentAndContinue = jest.fn(() => true);
    const tree = render(ctrl);
    await upload(tree);
    expect(ctrl.completeCurrentDocumentAndContinue).toHaveBeenCalledWith({ completedSelectedOptionId: '3' });
    expect(ctrl.goToStep).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });
});

describe('optional document (required: false)', () => {
  it('shows the skip link and continues the chain', () => {
    const ctrl = makeCtrl({ required: false });
    const tree = render(ctrl);
    expect(allText(tree)).toContain('Ce document est optionnel, ');
    act(() => { tree.root.findByProps({ testID: 'chained-skip' }).props.onPress(); });
    expect(ctrl.completeCurrentDocumentAndContinue).toHaveBeenCalled();
    expect(ctrl.goToStep).toHaveBeenCalledWith('success');
    act(() => { tree.unmount(); });
  });

  it('is hidden for required documents', () => {
    const tree = render(makeCtrl());
    expect(tree.root.findAllByProps({ testID: 'chained-skip-notice' })).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('is hidden while the option picker is open', () => {
    const tree = render(makeCtrl({ required: false, proposedOptions: [{ id: 1, label: 'A' }] }));
    expect(tree.root.findAllByProps({ testID: 'chained-skip-notice' })).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('is translated in English', () => {
    const tree = render(makeCtrl({ required: false }, { languageCode: 'en' }));
    expect(allText(tree)).toContain('This document is optional, ');
    act(() => { tree.unmount(); });
  });
});

describe('back and option picker', () => {
  it('reopens the option picker first, then exits the chained flow', () => {
    const ctrl = makeCtrl(
      { proposedOptions: [{ id: 1, label: 'A' }] },
      { selectedChainedDocumentOption: { id: 1, label: 'A' } },
    );
    const tree = render(ctrl);
    const back = () => tree.root.findAllByType('TouchableOpacity')[0];
    act(() => { back().props.onPress(); });
    expect(tree.root.findAllByProps({ testID: 'chained-option' }).length).toBeGreaterThan(0);
    expect(ctrl.exitChainedDocumentFlow).not.toHaveBeenCalled();
    act(() => { back().props.onPress(); });
    expect(ctrl.exitChainedDocumentFlow).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('hides the search box without options', () => {
    const tree = render(makeCtrl({ proposedOptions: [] }, {}));
    expect(tree.root.findAllByType('TextInput')).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('camera-only selection shows the camera notice and no upload card', () => {
    const tree = render(makeCtrl({ uploadEnabled: false }));
    expect(allText(tree)).toContain('Cette selection se poursuit avec la camera.');
    expect(tree.root.findAllByProps({ testID: 'chained-upload-surface' })).toHaveLength(0);
    act(() => { tree.unmount(); });
  });
});

describe('helpers', () => {
  it('fileExtension keeps allowed extensions and falls back to the MIME type', () => {
    expect(fileExtension({ name: 'a.PNG' })).toBe('png');
    expect(fileExtension({ name: 'a.exe', type: 'application/pdf' })).toBe('pdf');
    expect(fileExtension({ name: 'noext' })).toBe('jpg');
  });

  it('contentTypeForExtension', () => {
    expect(contentTypeForExtension('pdf')).toBe('application/pdf');
    expect(contentTypeForExtension('png')).toBe('image/png');
    expect(contentTypeForExtension('jpeg')).toBe('image/jpeg');
  });

  it('otherDocumentsFailure reads checks, validations or errors', () => {
    expect(otherDocumentsFailure({ validations: [{ validate: false, label: 'KO' }] })).toBe('KO');
    expect(otherDocumentsFailure({ errors: [{ validate: false, message: '' }] })).toBeNull();
    expect(otherDocumentsFailure({})).toBeNull();
  });
});
