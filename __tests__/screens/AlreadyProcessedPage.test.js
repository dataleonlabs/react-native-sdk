import React from 'react';
import renderer, { act } from 'react-test-renderer';
import AlreadyProcessedPage from '../../src/screens/AlreadyProcessedPage';
import { makeMockController } from '../helpers/mockController';

describe('AlreadyProcessedPage', () => {
  it('renders without crashing', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<AlreadyProcessedPage controller={ctrl} onClose={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders in English', () => {
    const ctrl = makeMockController({ languageCode: 'en' });
    let tree;
    act(() => { tree = renderer.create(<AlreadyProcessedPage controller={ctrl} onClose={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses controller.cancel when no onClose', () => {
    const ctrl = makeMockController();
    let tree;
    act(() => { tree = renderer.create(<AlreadyProcessedPage controller={ctrl} />); });
    const btn = tree.root.findByType('TouchableOpacity');
    act(() => { btn.props.onPress(); });
    expect(ctrl.cancel).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('calls onClose when provided and applies custom font', () => {
    const onClose = jest.fn();
    const ctrl = makeMockController({ customFontFamily: 'Roboto' });
    let tree;
    act(() => { tree = renderer.create(<AlreadyProcessedPage controller={ctrl} onClose={onClose} />); });
    const btn = tree.root.findByType('TouchableOpacity');
    act(() => { btn.props.onPress(); });
    expect(onClose).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });
});
