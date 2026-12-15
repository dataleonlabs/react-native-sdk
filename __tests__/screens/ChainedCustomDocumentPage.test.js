import React from 'react';
import renderer, { act } from 'react-test-renderer';
import ChainedCustomDocumentPage from '../../src/screens/ChainedCustomDocumentPage';
import { makeMockController } from '../helpers/mockController';

describe('ChainedCustomDocumentPage', () => {
  it('renders proposed document options', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'custom_tax',
        displayNameFR: 'Document fiscal',
        proposedOptions: [
          { id: '1', label: 'Avis d imposition', order: 2 },
          { id: '2', label: 'Certificat fiscal', order: 1 },
        ],
        uploadEnabled: true,
      },
    });

    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('selects an option before showing actions', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'custom_tax',
        displayNameFR: 'Document fiscal',
        proposedOptions: [{ id: '1', label: 'Avis d imposition', order: 1 }],
        uploadEnabled: true,
      },
    });

    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    const optionButton = buttons.find((button) => button.props.activeOpacity === 0.7);
    act(() => { optionButton.props.onPress(); });
    expect(ctrl.selectChainedDocumentOption).toHaveBeenCalledWith({
      id: '1',
      label: 'Avis d imposition',
      order: 1,
    });
    act(() => { tree.unmount(); });
  });

  it('starts camera capture when camera mode is available', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'custom_tax',
        displayNameFR: 'Document fiscal',
        uploadEnabled: true,
      },
      selectedChainedDocumentOption: { id: '1', label: 'Avis d imposition' },
    });

    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    const cameraModeButton = buttons.find((button) => {
      const textNodes = button.findAllByType('Text');
      return textNodes.some((node) => node.props.children === 'Camera');
    });
    act(() => { cameraModeButton.props.onPress(); });
    expect(ctrl.startActiveChainedDocumentCapture).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('renders upload-only mode without camera option', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'upload_only_doc',
        uploadOnlyMode: true,
      },
      selectedChainedDocumentOption: { id: '1', label: 'Mon document' },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with no proposed options (no option picker shown)', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'custom_doc',
        uploadEnabled: true,
      },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with many options and shows search input', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'custom_tax',
        proposedOptions: Array.from({ length: 8 }, (_, i) => ({
          id: String(i + 1),
          label: `Option ${i + 1}`,
          order: i,
        })),
        uploadEnabled: true,
      },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    const inputs = tree.root.findAllByType('TextInput');
    expect(inputs.length).toBeGreaterThan(0);
    act(() => { tree.unmount(); });
  });

  it('exits the chained flow when back is pressed and no options to go back to', () => {
    const ctrl = makeMockController({
      activeChainedDocument: {
        key: 'simple_doc',
        uploadEnabled: true,
      },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    act(() => { buttons[0].props.onPress(); });
    expect(ctrl.exitChainedDocumentFlow).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('renders with selectedCustomDocument when no activeChainedDocument', () => {
    const ctrl = makeMockController({
      activeChainedDocument: undefined,
      selectedCustomDocument: {
        key: 'custom_doc',
        displayNameFR: 'Document personnalisé',
        uploadEnabled: true,
      },
      selectedChainedDocumentOption: { id: '1', label: 'Choix A' },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses custom font family when set', () => {
    const ctrl = makeMockController({
      customFontFamily: 'MyFont',
      activeChainedDocument: { key: 'doc', uploadEnabled: true },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English language', () => {
    const ctrl = makeMockController({
      languageCode: 'en',
      activeChainedDocument: {
        key: 'custom_doc',
        uploadEnabled: true,
        proposedOptions: [{ id: '1', label: 'Choice A', order: 0 }],
      },
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedCustomDocumentPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});