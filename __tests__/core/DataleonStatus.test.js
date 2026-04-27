import { DataleonStatus } from '../../src/core/DataleonStatus';

describe('DataleonStatus', () => {
  it('defines all expected statuses', () => {
    expect(DataleonStatus.idle).toBe('IDLE');
    expect(DataleonStatus.started).toBe('STARTED');
    expect(DataleonStatus.finished).toBe('FINISHED');
    expect(DataleonStatus.canceled).toBe('CANCELED');
    expect(DataleonStatus.failed).toBe('FAILED');
    expect(DataleonStatus.error).toBe('ERROR');
    expect(DataleonStatus.aborted).toBe('ABORTED');
  });

  it('is frozen (immutable)', () => {
    expect(Object.isFrozen(DataleonStatus)).toBe(true);
  });

  it('has exactly 7 statuses', () => {
    expect(Object.keys(DataleonStatus)).toHaveLength(7);
  });

  it('cannot be modified', () => {
    expect(() => { DataleonStatus.newStatus = 'NEW'; }).toThrow();
  });
});
