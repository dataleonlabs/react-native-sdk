import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DataleonFlowScreen from '../../src/screens/DataleonFlowScreen';
import { DataleonConfig } from '../../src/core/DataleonConfig';
import { DataleonFlowStep } from '../../src/flow/DataleonFlowStep';
import { makeMockController } from '../helpers/mockController';

const cfg = new DataleonConfig({ sessionId: 's', token: 'tok' });

describe('DataleonFlowScreen', () => {
  it('renders with external controller (loading)', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.loading });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} onClose={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders welcome step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.welcome });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders error step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.error });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} onClose={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders alreadyProcessed step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.alreadyProcessed });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} onClose={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders cameraPermission step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.cameraPermission });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders documentType step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.documentType });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders documentCountry step', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.documentCountry });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders document (camera) step', () => {
    const ctrl = makeMockController({
      currentStep: DataleonFlowStep.document,
      documentType: 'id',
      documentCountry: 'FR',
      dashboardConfiguration: { kycDocumentTypeActivation: {} },
      uploadedFiles: new Map(),
    });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders chained custom document step', () => {
    const ctrl = makeMockController({
      currentStep: DataleonFlowStep.chainedCustomDocument,
      activeChainedDocument: {
        key: 'custom_tax',
        displayNameFR: 'Document fiscal',
        proposedOptions: [{ id: '1', label: 'Avis d imposition', order: 1 }],
        uploadEnabled: true,
      },
    });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders success (outro) step', () => {
    const ctrl = makeMockController({
      currentStep: DataleonFlowStep.success,
      dashboardConfiguration: {},
      uploadedFiles: new Map(),
      requestResult: { id: null, requestAPI: '' },
      apiService: { submitFinishedDocuments: jest.fn(() => new Promise(() => {})) },
    });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders with config only (creates internal controller)', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} onResult={jest.fn()} onClose={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders with custom stepBuilder', () => {
    const ctrl = makeMockController({ currentStep: DataleonFlowStep.loading });
    const stepBuilders = {
      [DataleonFlowStep.loading]: (c, step) => React.createElement('View', null, 'Custom'),
    };
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} stepBuilders={stepBuilders} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });

  it('renders default/fallback step', () => {
    const ctrl = makeMockController({ currentStep: 'unknown_step' });
    let tree;
    act(() => {
      tree = renderer.create(
        <DataleonFlowScreen config={cfg} controller={ctrl} onResult={jest.fn()} />,
      );
    });
    expect(tree).toBeDefined();
    act(() => { tree.unmount(); });
  });
});
