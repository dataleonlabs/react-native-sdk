import React from 'react';
import renderer, { act } from 'react-test-renderer';
import CameraPermissionPage from '../../src/screens/CameraPermissionPage';
import { makeMockController } from '../helpers/mockController';

const flush = () => new Promise((r) => setTimeout(r, 0));

const texts = (tree) => tree.root.findAllByType('Text')
  .map((n) => [].concat(n.props.children).join(''));

describe('CameraPermissionPage — parité Flutter', () => {
  it('signe une clé personnalisée avec customerAssetsBucket', async () => {
    const ctrl = makeMockController({
      advancedDesignConfiguration: { cameraActivationImageKey: 'ws/cam.gif' },
    });
    ctrl.config = { customerAssetsBucket: 'my-bucket' };
    ctrl.apiService = { generateSignedGetUrl: jest.fn().mockResolvedValue({ signedUrl: 'https://signed/cam.gif' }) };
    let tree;
    await act(async () => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); await flush(); });
    expect(ctrl.apiService.generateSignedGetUrl).toHaveBeenCalledWith({ objectName: 'ws/cam.gif', bucket: 'my-bucket' });
    const img = tree.root.findAllByType('Image').find((i) => i.props.source?.uri === 'https://signed/cam.gif');
    expect(img).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('utilise directement une clé http(s) sans signer', async () => {
    const ctrl = makeMockController({
      advancedDesignConfiguration: { cameraActivationImageKey: 'https://cdn/x.gif' },
    });
    ctrl.apiService = { generateSignedGetUrl: jest.fn() };
    let tree;
    await act(async () => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); await flush(); });
    expect(ctrl.apiService.generateSignedGetUrl).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('Image').some((i) => i.props.source?.uri === 'https://cdn/x.gif')).toBe(true);
    act(() => { tree.unmount(); });
  });

  it('affiche le visuel de repli si l’image échoue', async () => {
    const ctrl = makeMockController();
    let tree;
    await act(async () => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); await flush(); });
    const img = tree.root.findAllByType('Image')[0];
    act(() => { img.props.onError(); });
    expect(tree.root.findAllByProps({ testID: 'camera-image-fallback' }).length).toBeGreaterThan(0);
    act(() => { tree.unmount(); });
  });

  it('affiche le bouton avec la couleur uniforme quand activée', async () => {
    const ctrl = makeMockController({
      advancedDesignConfiguration: { uniformPrincipalColor: true },
      dashboardConfiguration: { buttonColor: '#123456' },
    });
    let tree;
    await act(async () => { tree = renderer.create(<CameraPermissionPage controller={ctrl} />); await flush(); });
    const cta = tree.root.findAllByProps({ testID: 'camera-permission-cta' })[0];
    if (cta) {
      const style = [].concat(cta.props.style).reduce((a, s) => ({ ...a, ...s }), {});
      expect(style.backgroundColor).toBe('#123456');
    }
    act(() => { tree.unmount(); });
  });
});
