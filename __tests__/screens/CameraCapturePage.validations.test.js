import {
  getValidationDefs,
  getValidationFailure,
} from '../../src/screens/CameraCapturePage';

// Réponse de /verifications/personal-data-checking telle que renvoyée par l'API :
// ni `success` ni `status`, les refus sont portés par `validations[].validate`.
function personalDataResponse(overrides = {}) {
  const base = {
    FullName: true,
    Country: true,
    ExpirationDate: true,
    Age18: true,
    MrzChecksum: true,
  };
  const values = { ...base, ...overrides };
  return {
    entities: [],
    validations: Object.entries(values).map(([name, validate]) => ({
      name,
      code: name,
      validate,
    })),
  };
}

describe('getValidationDefs', () => {
  it('personal data after passport front (no back phase) checks the 4 blocking controls', () => {
    const [personal, blacklist] = getValidationDefs('front', false, 'fr');
    expect(personal.path).toContain('personal-data-checking');
    expect(personal.wait).toBe(true);
    expect(personal.validations).toEqual(['FullName', 'Country', 'ExpirationDate', 'Age18']);
    expect(blacklist.wait).toBe(false);
  });

  it('no validation after the front when a back phase follows', () => {
    expect(getValidationDefs('front', true, 'fr')).toEqual([]);
  });

  it('face phase checks FaceSimilarity', () => {
    const [similarity] = getValidationDefs('face', false, 'fr');
    expect(similarity.validations).toEqual(['FaceSimilarity']);
    expect(similarity.wait).toBe(true);
  });
});

describe('getValidationFailure', () => {
  const [personal] = getValidationDefs('front', false, 'fr');
  const [similarity] = getValidationDefs('face', false, 'fr');

  it('passes when every expected control is valid', () => {
    expect(getValidationFailure(personalDataResponse(), personal)).toBeNull();
  });

  it('fails on an expired document with the dedicated message', () => {
    const failure = getValidationFailure(personalDataResponse({ ExpirationDate: false }), personal);
    expect(failure).toEqual({ name: 'ExpirationDate', message: personal.errorMessages.ExpirationDate });
    expect(failure.message).toMatch(/expiré/);
  });

  it('fails on a name mismatch', () => {
    const failure = getValidationFailure(personalDataResponse({ FullName: false }), personal);
    expect(failure.name).toBe('FullName');
    expect(failure.message).toBe(personal.errorMessages.FullName);
  });

  it('fails on a minor and on a country mismatch', () => {
    expect(getValidationFailure(personalDataResponse({ Age18: false }), personal).name).toBe('Age18');
    expect(getValidationFailure(personalDataResponse({ Country: false }), personal).name).toBe('Country');
  });

  it('reports the first failing control in response order', () => {
    const failure = getValidationFailure(
      personalDataResponse({ FullName: false, ExpirationDate: false }),
      personal,
    );
    expect(failure.name).toBe('FullName');
  });

  it('ignores failing controls that are not expected by the definition', () => {
    expect(getValidationFailure(personalDataResponse({ MrzChecksum: false }), personal)).toBeNull();
  });

  it('ignores a missing or non-false validate value', () => {
    const r = { validations: [{ name: 'ExpirationDate' }, { name: 'FullName', validate: null }] };
    expect(getValidationFailure(r, personal)).toBeNull();
  });

  it('reads validations nested under data', () => {
    const r = { data: personalDataResponse({ ExpirationDate: false }) };
    expect(getValidationFailure(r, personal).name).toBe('ExpirationDate');
  });

  it('fails on a face mismatch with the generic face message', () => {
    const r = { validations: [{ name: 'FaceSimilarity', validate: false }] };
    expect(getValidationFailure(r, similarity)).toEqual({
      name: 'FaceSimilarity',
      message: similarity.errorMessage,
    });
  });

  it('keeps the historical global flags (success/status/error)', () => {
    expect(getValidationFailure({ success: false }, personal)).toEqual({
      name: null,
      message: personal.errorMessage,
    });
    expect(getValidationFailure({ status: false }, personal)).not.toBeNull();
    expect(getValidationFailure({ error: 'boom' }, personal)).not.toBeNull();
    expect(getValidationFailure({ data: { success: false } }, personal)).not.toBeNull();
  });

  it('returns null for an empty or non-object response', () => {
    expect(getValidationFailure({}, personal)).toBeNull();
    expect(getValidationFailure(null, personal)).toBeNull();
  });

  it('falls back to French messages for languages without translations', () => {
    const [personalDe] = getValidationDefs('front', false, 'de');
    expect(personalDe.errorMessages.ExpirationDate).toBe(personal.errorMessages.ExpirationDate);
  });
});
