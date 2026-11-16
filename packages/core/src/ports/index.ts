// Ports: how core reaches its environment (storage, time, network). Adapters live in the
// apps (extension/src/lib/platform/, desktop later); core only sees these interfaces.
export { readKey, type KeyValueStore, type StorageChange, type StorageChanges } from './key-value-store';
export { createMemoryStore, type MemoryStore } from './memory-store';
export { systemClock, type Clock } from './clock';
export type { HttpFetch, HttpRequestInit, HttpResponse } from './http';
