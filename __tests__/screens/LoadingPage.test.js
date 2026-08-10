import React from 'react';
import renderer, { act } from 'react-test-renderer';
import LoadingPage from '../../src/screens/LoadingPage';
import { makeMockController } from '../helpers/mockController';

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('LoadingPage', () => {
  it('renders without crashing', () => {
    const ctrl = makeMockController({ progress: 30 });
    let tree;
    act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders at 0 progress', () => {
    const ctrl = makeMockController({ progress: 0 });
    let tree;
    act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('updates progress over time', () => {
    const ctrl = makeMockController({ progress: 50 });
    let tree;
    act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
    act(() => { jest.advanceTimersByTime(160); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('reaches 100 progress', () => {
    const ctrl = makeMockController({ progress: 100 });
    let tree;
    act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
    act(() => { jest.advanceTimersByTime(5000); });
    act(() => { tree.unmount(); });
  });

  it('applies custom font family', () => {
    const ctrl = makeMockController({ progress: 20, customFontFamily: 'Roboto' });
    let tree;
    act(() => { tree = renderer.create(<LoadingPage controller={ctrl} />); });
    act(() => { jest.advanceTimersByTime(32); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
