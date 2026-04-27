import React from 'react';
import renderer, { act } from 'react-test-renderer';
import ErrorPage from '../../src/screens/ErrorPage';
import { makeMockController } from '../helpers/mockController';

describe('ErrorPage', () => {
  it('renders without crashing', () => {
    const ctrl = makeMockController({ configErrorMessage: 'Some error' });
    let tree;
    act(() => { tree = renderer.create(<ErrorPage controller={ctrl} onClose={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with undefined error message', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<ErrorPage controller={ctrl} onClose={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses controller.cancel when no onClose', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<ErrorPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
