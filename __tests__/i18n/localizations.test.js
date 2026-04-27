import { t, enrichCustomDoc, customDocLabel } from '../../src/i18n/localizations';

describe('t (translate)', () => {
  it('returns French translation for known key', () => {
    const result = t('fr', 'intro.startVerification');
    expect(result).toBe('Démarrer ma vérification');
  });

  it('returns English translation', () => {
    const result = t('en', 'intro.startVerification');
    expect(result).toBe('Start my verification');
  });

  it('falls back to French for unknown language', () => {
    const result = t('zz', 'intro.startVerification');
    expect(result).toBe('Démarrer ma vérification');
  });

  it('returns fallback when key is missing', () => {
    const result = t('fr', 'nonexistent.key', 'default-value');
    expect(result).toBe('default-value');
  });

  it('returns key itself when no fallback and key missing', () => {
    const result = t('fr', 'totally.unknown');
    expect(result).toBe('totally.unknown');
  });

  it('substitutes template params', () => {
    const result = t('fr', 'cameraCapture.frontLabel', '', { document: 'passeport' });
    expect(result).toContain('passeport');
    expect(result).not.toContain('{{document}}');
  });

  it('handles nested keys with dot notation', () => {
    const result = t('fr', 'intro.requirements.idDocument');
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('returns fallback for partially resolved path', () => {
    const result = t('fr', 'intro.requirements.nonexistent', 'fb');
    expect(result).toBe('fb');
  });

  it('resolves Spanish translations', () => {
    const result = t('es', 'intro.startVerification');
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('resolves Arabic translations', () => {
    const result = t('ar', 'intro.startVerification');
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('resolves Italian translations', () => {
    const result = t('it', 'intro.startVerification');
    expect(typeof result).toBe('string');
  });

  it('resolves Portuguese translations', () => {
    const result = t('pt', 'intro.startVerification');
    expect(typeof result).toBe('string');
  });

  it('resolves German translations', () => {
    const result = t('de', 'intro.startVerification');
    expect(typeof result).toBe('string');
  });

  it('resolves Dutch translations', () => {
    const result = t('nl', 'intro.startVerification');
    expect(typeof result).toBe('string');
  });

  it('handles multiple params', () => {
    // Using a key that has {{document}} placeholder
    const result = t('fr', 'cameraCapture.frontLabel', '', { document: 'CNI' });
    expect(result).toContain('CNI');
  });

  it('does not crash on empty params', () => {
    const result = t('fr', 'intro.startVerification', '', {});
    expect(result).toBe('Démarrer ma vérification');
  });
});

describe('enrichCustomDoc', () => {
  it('adds labelKey for standard doc key', () => {
    const result = enrichCustomDoc({ key: 'passport' }, []);
    expect(result.labelKey).toBe('documentListType.passport');
  });

  it('preserves doc fields', () => {
    const result = enrichCustomDoc({ key: 'passport', foo: 'bar' }, []);
    expect(result.foo).toBe('bar');
    expect(result.key).toBe('passport');
  });

  it('merges matching validator', () => {
    const result = enrichCustomDoc(
      { key: 'rib' },
      [{ key: 'rib', maxPages: 2 }, { key: 'other' }],
    );
    expect(result.maxPages).toBe(2);
  });

  it('skips non-matching validators', () => {
    const result = enrichCustomDoc(
      { key: 'rib' },
      [{ key: 'other', maxPages: 5 }],
    );
    expect(result.maxPages).toBeUndefined();
  });

  it('handles doc without standard key', () => {
    const result = enrichCustomDoc({ key: 'custom_unknown' }, []);
    expect(result.labelKey).toBeUndefined();
    expect(result.key).toBe('custom_unknown');
  });

  it('handles empty key', () => {
    const result = enrichCustomDoc({}, []);
    expect(result.key).toBeUndefined();
  });

  it('validator overrides doc fields', () => {
    const result = enrichCustomDoc(
      { key: 'passport', label: 'old' },
      [{ key: 'passport', label: 'new' }],
    );
    expect(result.label).toBe('new');
  });

  it('skips null validators', () => {
    const result = enrichCustomDoc({ key: 'rib' }, [null, undefined, { key: 'rib', extra: true }]);
    expect(result.extra).toBe(true);
  });
});

describe('customDocLabel', () => {
  it('returns translated label if label key resolves', () => {
    // Using a known translation key
    const result = customDocLabel('fr', { label: 'documentListType.passport' });
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('returns displayNameFR for French', () => {
    const result = customDocLabel('fr', { displayNameFR: 'Carte Grise', displayNameEN: 'Vehicle Card' });
    expect(result).toBe('Carte Grise');
  });

  it('returns displayNameEN for English', () => {
    const result = customDocLabel('en', { displayNameFR: 'Carte Grise', displayNameEN: 'Vehicle Card' });
    expect(result).toBe('Vehicle Card');
  });

  it('falls back to EN when FR is empty for French lang', () => {
    const result = customDocLabel('fr', { displayNameFR: '', displayNameEN: 'Fallback EN' });
    expect(result).toBe('Fallback EN');
  });

  it('falls back to FR when EN is empty for English lang', () => {
    const result = customDocLabel('en', { displayNameFR: 'Fallback FR', displayNameEN: '' });
    expect(result).toBe('Fallback FR');
  });

  it('falls back to FR for other languages', () => {
    const result = customDocLabel('de', { displayNameFR: 'Nom FR' });
    expect(result).toBe('Nom FR');
  });

  it('falls back to name field', () => {
    const result = customDocLabel('fr', { name: 'DocName' });
    expect(result).toBe('DocName');
  });

  it('falls back to labelKey translation', () => {
    const result = customDocLabel('fr', { labelKey: 'documentListType.passport' });
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('falls back to doc.key as last resort', () => {
    const result = customDocLabel('fr', { key: 'unknown_doc' });
    expect(result).toBe('unknown_doc');
  });

  it('returns empty string for empty doc', () => {
    const result = customDocLabel('fr', {});
    expect(result).toBe('');
  });

  it('label that does not resolve returns next fallback', () => {
    const result = customDocLabel('fr', { label: 'no.such.key', displayNameFR: 'FR Name' });
    expect(result).toBe('FR Name');
  });

  it('trims whitespace from displayNames', () => {
    const result = customDocLabel('fr', { displayNameFR: '  Spaced  ' });
    expect(result).toBe('Spaced');
  });
});
