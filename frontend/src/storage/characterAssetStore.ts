import {
  MAX_CHARACTER_IMAGES,
  MAX_CHARACTER_IMAGE_STORAGE_BYTES,
  type CharacterImageMime
} from '../core/character-image';

const DATABASE_NAME = 'astrix-pocket-worlds:character-assets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'images';

export interface StoredCharacterImage {
  id: string;
  fileName: string;
  mimeType: CharacterImageMime;
  byteSize: number;
  width: number;
  height: number;
  createdAt: string;
  blob: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB is not available.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local image storage.'));
    request.onblocked = () => reject(new Error('Local image storage is blocked by another tab.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Local image storage transaction was aborted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Local image storage transaction failed.'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local image storage request failed.'));
  });
}

export async function listCharacterImages(): Promise<StoredCharacterImage[]> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const result = requestResult(transaction.objectStore(STORE_NAME).getAll()) as Promise<StoredCharacterImage[]>;
    const [records] = await Promise.all([result, transactionDone(transaction)]);
    return records.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  } finally {
    database.close();
  }
}

export async function saveCharacterImage(
  input: Omit<StoredCharacterImage, 'id' | 'createdAt'>
): Promise<StoredCharacterImage> {
  const existing = await listCharacterImages();
  if (existing.length >= MAX_CHARACTER_IMAGES) throw new Error('Your local Character Library is full (20 images).');
  const usedBytes = existing.reduce((total, image) => total + image.byteSize, 0);
  if (usedBytes + input.byteSize > MAX_CHARACTER_IMAGE_STORAGE_BYTES) {
    throw new Error('Character Library storage is limited to 64 MB in this browser.');
  }
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'image-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1_000_000).toString(36);
  const record: StoredCharacterImage = { ...input, id, createdAt: new Date().toISOString() };
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const result = requestResult(transaction.objectStore(STORE_NAME).add(record));
    await Promise.all([result, transactionDone(transaction)]);
    return record;
  } finally {
    database.close();
  }
}

export async function deleteCharacterImage(id: string): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const result = requestResult(transaction.objectStore(STORE_NAME).delete(id));
    await Promise.all([result, transactionDone(transaction)]);
  } finally {
    database.close();
  }
}
