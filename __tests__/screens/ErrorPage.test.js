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
    const btn = tree.root.findByType('TouchableOpacity');
    act(() => { btn.props.onPress(); });
    expect(ctrl.cancel).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('calls onClose when provided', () => {
    const onClose = jest.fn();
    const ctrl = makeMockController({ customFontFamily: 'Roboto' });
    let tree;
    act(() => { tree = renderer.create(<ErrorPage controller={ctrl} onClose={onClose} />); });
    const btn = tree.root.findByType('TouchableOpacity');
    act(() => { btn.props.onPress(); });
    expect(onClose).toHaveBeenCalled();
    expect(ctrl.cancel).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });
});
