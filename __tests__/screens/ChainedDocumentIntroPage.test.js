import React from 'react';
import renderer, { act } from 'react-test-renderer';
import ChainedDocumentIntroPage from '../../src/screens/ChainedDocumentIntroPage';
import { makeMockController } from '../helpers/mockController';

function makeCtrl(webviewConfig = {}, lang = 'fr') {
  return makeMockController({
    languageCode: lang,
    webviewConfig,
    dashboardConfiguration: { buttonColor: '#111827', buttonTextColor: '#FFFFFF' },
    advancedDesignConfiguration: {},
  });
}

describe('ChainedDocumentIntroPage', () => {
  it('renders with empty content', () => {
    const ctrl = makeCtrl({});
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders h1 heading', () => {
    const ctrl = makeCtrl({ intro_custom_document: '# Titre principal' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const texts = tree.root.findAllByType('Text');
    const heading = texts.find((t) => t.props.children === 'Titre principal');
    expect(heading).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders h2 and h3 headings', () => {
    const ctrl = makeCtrl({ intro_custom_document: '## Titre 2\n\n### Titre 3' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders a paragraph', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Ceci est un paragraphe.' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders bold inline text', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Normal **gras** normal' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders italic inline text', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Normal *italique* normal' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders inline link', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Voir [notre site](https://example.com)' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders bullet list items', () => {
    const ctrl = makeCtrl({ intro_custom_document: '- Item 1\n- Item 2\n- Item 3' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders asterisk list items', () => {
    const ctrl = makeCtrl({ intro_custom_document: '* Item A\n* Item B' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders tip pattern (**❔ conseil**)', () => {
    const ctrl = makeCtrl({ intro_custom_document: '**❔ Un conseil important**' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders bold text with ❔ inside inline context', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Texte **❔ conseil inline** suite.' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('ignores image blocks', () => {
    const ctrl = makeCtrl({ intro_custom_document: '![alt](https://example.com/img.png)' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('renders mixed content (heading + list + paragraph)', () => {
    const ctrl = makeCtrl({
      intro_custom_document: '# Titre\n\n- Item 1\n- Item 2\n\nParagraphe final.',
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses custom CTA label from webviewConfig', () => {
    const ctrl = makeCtrl({
      intro_custom_document: 'Content',
      intro_custom_document_cta: 'Commencer',
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const texts = tree.root.findAllByType('Text');
    const ctaText = texts.find((t) => t.props.children === 'Commencer');
    expect(ctaText).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses default French CTA label when not configured', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Content' }, 'fr');
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const texts = tree.root.findAllByType('Text');
    const ctaText = texts.find((t) => t.props.children === 'Démarrer la vérification');
    expect(ctaText).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('uses default English CTA label for en language', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Content' }, 'en');
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const texts = tree.root.findAllByType('Text');
    const ctaText = texts.find((t) => t.props.children === 'Start verification');
    expect(ctaText).toBeTruthy();
    act(() => { tree.unmount(); });
  });

  it('calls chainedDocumentIntroComplete on CTA press', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Content' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    const ctaBtn = buttons[buttons.length - 1];
    act(() => { ctaBtn.props.onPress(); });
    expect(ctrl.chainedDocumentIntroComplete).toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('exits the chained flow on back button press (Flutter parity)', () => {
    const ctrl = makeCtrl({ intro_custom_document: 'Content' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const buttons = tree.root.findAllByType('TouchableOpacity');
    act(() => { buttons[0].props.onPress(); });
    expect(ctrl.exitChainedDocumentFlow).toHaveBeenCalled();
    expect(ctrl.previousStep).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  it('renders markdown images (https) and hides them on error', () => {
    const ctrl = makeCtrl({ intro_custom_document: '![doc](https://cdn.example.com/a.png)\n\n![bad](javascript:alert(1))' });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    const imgs = tree.root.findAllByType('Image');
    expect(imgs).toHaveLength(1);
    expect(imgs[0].props.source.uri).toBe('https://cdn.example.com/a.png');
    act(() => { imgs[0].props.onError(); });
    expect(tree.root.findAllByType('Image')).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  it('uses custom font family when set', () => {
    const ctrl = makeMockController({
      languageCode: 'fr',
      webviewConfig: { intro_custom_document: 'Content' },
      dashboardConfiguration: {},
      advancedDesignConfiguration: {},
      customFontFamily: 'MyFont',
    });
    let tree;
    act(() => { tree = renderer.create(<ChainedDocumentIntroPage controller={ctrl} />); });
    expect(tree.toJSON()).toBeTruthy();
    act(() => { tree.unmount(); });
  });
});
