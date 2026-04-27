import { parseColor } from '../../src/utils/color';

describe('parseColor', () => {
  it('returns fallback for null input', () => {
    expect(parseColor(null, '#000')).toBe('#000');
  });

  it('returns fallback for undefined input', () => {
    expect(parseColor(undefined, '#FFF')).toBe('#FFF');
  });

  it('returns fallback for empty string', () => {
    expect(parseColor('', '#AAA')).toBe('#AAA');
  });

  it('parses 6-digit hex with #', () => {
    expect(parseColor('#FF5733', '#000')).toBe('#FF5733');
  });

  it('parses 6-digit hex without #', () => {
    expect(parseColor('FF5733', '#000')).toBe('#FF5733');
  });

  it('parses 8-digit hex (ARGB) and strips alpha', () => {
    expect(parseColor('FFAABBCC', '#000')).toBe('#AABBCC');
  });

  it('parses 8-digit hex with # and strips alpha', () => {
    expect(parseColor('#FFAABBCC', '#000')).toBe('#AABBCC');
  });

  it('returns fallback for invalid color', () => {
    expect(parseColor('not-a-color', '#222')).toBe('#222');
  });

  it('returns fallback for too-short hex', () => {
    expect(parseColor('FFF', '#111')).toBe('#111');
  });

  it('returns fallback for too-long hex', () => {
    expect(parseColor('AABBCCDDEE', '#000')).toBe('#000');
  });

  it('is case-insensitive', () => {
    expect(parseColor('aabbcc', '#000')).toBe('#aabbcc');
  });

  it('handles lowercase 8-digit hex', () => {
    expect(parseColor('ff112233', '#000')).toBe('#112233');
  });
});
