import React from 'react';
import renderer, { act } from 'react-test-renderer';
import StepScaffold from '../../src/widgets/StepScaffold';
import { makeMockController } from '../helpers/mockController';

describe('StepScaffold', () => {
  it('renders with title and description', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => {
      tree = renderer.create(
        <StepScaffold controller={ctrl} title="Test Title" description="Test description">
          <></>
        </StepScaffold>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders without description', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => {
      tree = renderer.create(
        <StepScaffold controller={ctrl} title="Title only">
          <></>
        </StepScaffold>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with bottom element', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => {
      tree = renderer.create(
        <StepScaffold controller={ctrl} title="Title" bottom={React.createElement('View', null)}>
          <></>
        </StepScaffold>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with logo URL', () => {
    const ctrl = makeMockController({
      dashboardConfiguration: { logo: 'https://example.com/logo.png' },
    });
    let tree;
    act(() => {
      tree = renderer.create(
        <StepScaffold controller={ctrl} title="With Logo">
          <></>
        </StepScaffold>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders fallback logo when no URL', () => {
    const ctrl = makeMockController({ dashboardConfiguration: {} });
    let tree;
    act(() => {
      tree = renderer.create(
        <StepScaffold controller={ctrl} title="No Logo">
          <></>
        </StepScaffold>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
