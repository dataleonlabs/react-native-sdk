import React from 'react';
import renderer, { act } from 'react-test-renderer';
import {
  IconBack, IconArrowRight, IconChevronRight, IconChevronDown,
  IconSearch, IconCamera, IconIdCard, IconSelfie, IconShield,
  IconCheck, IconWarning, IconGlobe, IconClose, IconLock,
  IconZap, IconSun, IconEye, IconFace, IconFileText,
  IconHand, IconGrid, IconPassport, IconDriverLicense,
} from '../../src/components/Icons';

const icons = {
  IconBack, IconArrowRight, IconChevronRight, IconChevronDown,
  IconSearch, IconCamera, IconIdCard, IconSelfie, IconShield,
  IconCheck, IconWarning, IconGlobe, IconClose, IconLock,
  IconZap, IconSun, IconEye, IconFace, IconFileText,
  IconHand, IconGrid, IconPassport, IconDriverLicense,
};

describe('Icons', () => {
  Object.entries(icons).forEach(([name, Icon]) => {
    it(`${name} renders with defaults`, () => {
      let tree;
      act(() => { tree = renderer.create(<Icon />); });
      expect(tree.toJSON()).toBeTruthy();
      act(() => { tree.unmount(); });
    });

    it(`${name} renders with custom size and color`, () => {
      let tree;
      act(() => { tree = renderer.create(<Icon size={32} color="#FF0000" />); });
      expect(tree.toJSON()).toBeTruthy();
      act(() => { tree.unmount(); });
    });
  });

  it('exports 23 icons', () => {
    expect(Object.keys(icons)).toHaveLength(23);
  });
});
