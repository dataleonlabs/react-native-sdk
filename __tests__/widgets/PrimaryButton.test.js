import React from 'react';
import renderer, { act } from 'react-test-renderer';
import PrimaryButton from '../../src/widgets/PrimaryButton';

describe('PrimaryButton', () => {
  it('renders with label', () => {
    let tree;
    act(() => { tree = renderer.create(<PrimaryButton label="Continue" onPress={jest.fn()} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders disabled state', () => {
    let tree;
    act(() => { tree = renderer.create(<PrimaryButton label="Disabled" onPress={jest.fn()} disabled={true} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with custom colors', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        <PrimaryButton label="Custom" onPress={jest.fn()} backgroundColor="#FF0000" textColor="#00FF00" />,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders with style override', () => {
    let tree;
    act(() => { tree = renderer.create(<PrimaryButton label="Styled" onPress={jest.fn()} style={{ marginTop: 10 }} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
