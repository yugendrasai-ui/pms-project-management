import "@testing-library/jest-dom";

const memoryStorage = new Map<string, string>();
const storagePolyfill: Storage = {
  get length() {
    return memoryStorage.size;
  },
  clear() {
    memoryStorage.clear();
  },
  getItem(key: string) {
    return memoryStorage.has(key) ? memoryStorage.get(key)! : null;
  },
  key(index: number) {
    return Array.from(memoryStorage.keys())[index] ?? null;
  },
  removeItem(key: string) {
    memoryStorage.delete(key);
  },
  setItem(key: string, value: string) {
    memoryStorage.set(key, String(value));
  },
};

Object.defineProperty(window, "localStorage", {
  value: storagePolyfill,
  writable: true,
});
Object.defineProperty(globalThis, "localStorage", {
  value: storagePolyfill,
  writable: true,
});
