import { parseDataleonSession } from '../../src/models/Session';

describe('parseDataleonSession', () => {
  it('parses a complete session', () => {
    const result = parseDataleonSession({
      id: 'sess-123',
      status: 'active',
      metadata: { key: 'value' },
    });
    expect(result.id).toBe('sess-123');
    expect(result.status).toBe('active');
    expect(result.metadata).toEqual({ key: 'value' });
  });

  it('defaults id to empty string', () => {
    const result = parseDataleonSession({});
    expect(result.id).toBe('');
  });

  it('defaults status to unknown', () => {
    const result = parseDataleonSession({});
    expect(result.status).toBe('unknown');
  });

  it('passes metadata as undefined when not provided', () => {
    const result = parseDataleonSession({});
    expect(result.metadata).toBeUndefined();
  });

  it('preserves all metadata fields', () => {
    const meta = { foo: 'bar', num: 42, nested: { a: 1 } };
    const result = parseDataleonSession({ id: 'x', status: 's', metadata: meta });
    expect(result.metadata).toEqual(meta);
  });
});
