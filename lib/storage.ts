/**
 * Keeps the SDK's call/login logs in localStorage until Logger.send() uploads them.
 *
 * The log is stored as one JSON-encoded string of newline-separated lines. It is
 * capped at MAX_LOG_CHARS (oldest lines are dropped first), and every storage call
 * is guarded: localStorage can be full, disabled, or hold a corrupt value, and
 * none of that may break SDK init or a call.
 */
export const MAX_LOG_CHARS = 512 * 1024;

export default class Storage {
  protected static instance: Storage | null = null;

  protected TAG: string = "VobizLogStorage";

  public static getInstance(): Storage {
    if (!this.instance) {
      this.instance = new Storage();
    }
    return this.instance;
  }

  public setData(data, arg1, arg2) {
    try {
      const newLog = `${data}${arg1}${arg2}`;
      const oldLog = this.readLog();
      const log = Storage.trim(oldLog ? `${oldLog}\n${newLog}` : newLog);
      if (this.write(log)) return;
      // Still no room (other keys on the origin use the quota): keep only the
      // newest line rather than failing.
      if (this.write(Storage.trim(newLog))) return;
      this.clear();
    } catch (e) {
      // Logging must never throw into the SDK.
    }
  }

  getData = (): any => {
    try {
      return window.localStorage.getItem(this.TAG) ?? '';
    } catch (e) {
      return '';
    }
  };

  clear = (): any => {
    try {
      window.localStorage.removeItem(this.TAG);
    } catch (e) {
      // ignore
    }
  };

  /** Keep the newest MAX_LOG_CHARS characters, cut at a line boundary. */
  static trim(log: string): string {
    if (log.length <= MAX_LOG_CHARS) return log;
    const tail = log.slice(log.length - MAX_LOG_CHARS);
    const nl = tail.indexOf('\n');
    return nl === -1 ? tail : tail.slice(nl + 1);
  }

  private readLog(): string {
    const raw = this.getData();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'string' ? parsed : '';
    } catch (e) {
      return ''; // corrupt value: start over
    }
  }

  private write(log: string): boolean {
    try {
      window.localStorage.setItem(this.TAG, JSON.stringify(log));
      return true;
    } catch (e) {
      return false;
    }
  }
}
