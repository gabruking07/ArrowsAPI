/**
 * Synchronous repository boundary for the existing game save formats.
 *
 * The current implementation delegates to browser localStorage so the web
 * build and Android WebView retain their existing behavior. A native SQLite
 * repository can replace this adapter without coupling game/UI code to SQL.
 */
export class BrowserStorageRepository {
  constructor(getStorage = () => globalThis.localStorage) {
    this.getStorage = getStorage;
  }

  getItem(key) {
    try { return this.getStorage()?.getItem(key) ?? null; }
    catch { return null; }
  }

  setItem(key, value) {
    try { this.getStorage()?.setItem(String(key), String(value)); }
    catch { /* Preserve the current in-memory game state if storage is full/unavailable. */ }
  }

  removeItem(key) {
    try { this.getStorage()?.removeItem(key); }
    catch { /* Storage recovery is handled by the caller's next save. */ }
  }

  key(index) {
    try { return this.getStorage()?.key(index) ?? null; }
    catch { return null; }
  }

  get length() {
    try { return this.getStorage()?.length ?? 0; }
    catch { return 0; }
  }
}

export const storageRepository = new BrowserStorageRepository();
