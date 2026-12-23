import { IconProject, SavedTemplate, SwatchTheme } from '../types/icon';

const DB_NAME = 'aeroicon_studio_db';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const KEY_PROJECT = 'active_project_v1';
const KEY_TEMPLATES = 'saved_templates_v1';
const KEY_SWATCHES = 'custom_swatches_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Gracefully skip if quota exceeded
    }
  }
}

export async function loadActiveProject(): Promise<IconProject | null> {
  return idbGet<IconProject>(KEY_PROJECT);
}

export async function saveActiveProject(project: IconProject): Promise<void> {
  return idbSet<IconProject>(KEY_PROJECT, project);
}

export async function loadSavedTemplates(): Promise<SavedTemplate[]> {
  return (await idbGet<SavedTemplate[]>(KEY_TEMPLATES)) ?? [];
}

export async function saveSavedTemplates(templates: SavedTemplate[]): Promise<void> {
  return idbSet<SavedTemplate[]>(KEY_TEMPLATES, templates);
}

export async function loadCustomSwatches(): Promise<SwatchTheme[]> {
  return (await idbGet<SwatchTheme[]>(KEY_SWATCHES)) ?? [];
}

export async function saveCustomSwatches(swatches: SwatchTheme[]): Promise<void> {
  return idbSet<SwatchTheme[]>(KEY_SWATCHES, swatches);
}
