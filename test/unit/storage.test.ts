import Storage, { MAX_LOG_CHARS } from '../../lib/storage';

const TAG = 'VobizLogStorage';

describe('Storage (SDK log buffer)', () => {
  const storage = Storage.getInstance();

  beforeEach(() => {
    jest.restoreAllMocks();
    window.localStorage.clear();
  });

  it('appends lines in the format Logger.send() reads', () => {
    storage.setData('a', 'b', 'c');
    storage.setData('d', 'e', 'f');
    expect(JSON.parse(storage.getData())).toBe('abc\ndef');
  });

  it('caps the log and drops the oldest lines', () => {
    const line = 'x'.repeat(1000);
    for (let i = 0; i < 700; i += 1) storage.setData(`${i}:`, line, '');
    const log: string = JSON.parse(storage.getData());
    expect(log.length).toBeLessThanOrEqual(MAX_LOG_CHARS);
    expect(log.startsWith('0:')).toBe(false);
    expect(log.endsWith(`699:${line}`)).toBe(true);
    expect(log.split('\n')[0]).toMatch(/^\d+:x+$/); // cut on a line boundary
  });

  it('does not throw when localStorage is over quota', () => {
    storage.setData('old', '', '');
    jest.spyOn(Object.getPrototypeOf(window.localStorage), 'setItem').mockImplementation(() => {
      throw new DOMException('exceeded the quota', 'QuotaExceededError');
    });
    expect(() => storage.setData('new', '', '')).not.toThrow();
    expect(window.localStorage.getItem(TAG)).toBeNull(); // cleared, so the next write can succeed
  });

  it('keeps just the newest line if the full log will not fit', () => {
    storage.setData('old', '', '');
    const proto = Object.getPrototypeOf(window.localStorage);
    const real = proto.setItem;
    jest.spyOn(proto, 'setItem').mockImplementation(function (this: any, k: string, v: string) {
      if (v.includes('old')) throw new DOMException('exceeded the quota', 'QuotaExceededError');
      return real.call(this, k, v);
    });
    storage.setData('new', '', '');
    expect(JSON.parse(storage.getData())).toBe('new');
  });

  it('recovers from a corrupt stored value', () => {
    window.localStorage.setItem(TAG, '{not json');
    expect(() => storage.setData('a', '', '')).not.toThrow();
    expect(JSON.parse(storage.getData())).toBe('a');
  });

  it('does not throw when localStorage is unavailable', () => {
    jest.spyOn(Object.getPrototypeOf(window.localStorage), 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(storage.getData()).toBe('');
    expect(() => storage.setData('a', '', '')).not.toThrow();
  });
});
