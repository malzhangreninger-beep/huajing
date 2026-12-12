import type { JournalEntryData } from "@/components/journal/journal-content";
import { journalImageTypes, maxJournalAttachmentBytes } from "./journal-attachments";
import type { JournalMoodFields } from "./journal-mood";
import { emptySpaceLayout, importLayout, placeInSpace, unfiledSpace, writeSpaceLayout, type ImportFile, type SpaceLayout } from "./collection-spaces";

const databaseName = "huajing-journal";
const entriesStore = "entries";
const filesStore = "files";
const spacesStore = "spaces";

export const localJournalScope = "local";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 2);
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) {
        request.result.createObjectStore(entriesStore, { keyPath: "id" });
        request.result.createObjectStore(filesStore);
      }
      if (oldVersion < 2) request.result.createObjectStore(spacesStore);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transact<T>(
  stores: string[],
  mode: IDBTransactionMode,
  run: (transaction: IDBTransaction) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(stores, mode);
      transaction.onabort = () => reject(transaction.error ?? new Error("本地保存已中断"));
      let request: IDBRequest<T>;
      transaction.oncomplete = () => resolve(request.result);
      try {
        request = run(transaction);
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

export async function listJournalSpaces(scope: string): Promise<SpaceLayout> {
  return (await transact([spacesStore], "readonly", (transaction) =>
    transaction.objectStore(spacesStore).get(scope))) ?? emptySpaceLayout;
}

export async function changeJournalSpaces(scope: string, update: (layout: SpaceLayout) => SpaceLayout) {
  let updateError: unknown;
  try {
    await transact([spacesStore], "readwrite", (transaction) =>
      writeSpaceLayout(transaction.objectStore(spacesStore), scope, update, (error) => { updateError = error; }));
  } catch (error) {
    throw updateError ?? error;
  }
}

export async function listLocalJournalEntries() {
  const entries: JournalEntryData[] = await transact([entriesStore], "readonly", (transaction) =>
    transaction.objectStore(entriesStore).getAll()
  );
  return entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

type JournalDraft = JournalMoodFields & {
  content: string;
  imageUrl?: string;
  tags: string[];
  files: File[];
};

function makeRecord(entry: JournalDraft) {
  const id = crypto.randomUUID();
  const attachments = entry.files.map((file) => ({
    path: `${id}/${crypto.randomUUID()}`,
    name: file.name,
    size: file.size,
    ...(journalImageTypes.includes(file.type) && { imageType: file.type }),
  }));
  const record = {
    id,
    content: entry.content,
    tags: entry.tags,
    mood: entry.mood,
    metadata: entry.metadata,
    image_urls: entry.imageUrl ? [entry.imageUrl] : [],
    attachments,
    created_at: new Date().toISOString(),
  } satisfies JournalEntryData;
  return record;
}

export async function importLocalJournal(rows: ImportFile[]) {
  const records = rows.map(({ file, space, text }) => {
    if (!file.size || file.size > maxJournalAttachmentBytes) throw new Error("素材大小不符合要求");
    const record = makeRecord({ files: [file], content: text, tags: [], mood: null });
    return { record, id: record.id, file, space };
  });
  await transact([entriesStore, filesStore, spacesStore], "readwrite", (transaction) => {
    for (const { record, file } of records) {
      transaction.objectStore(filesStore).add(file, record.attachments[0].path);
      transaction.objectStore(entriesStore).add(record);
    }
    return writeSpaceLayout(transaction.objectStore(spacesStore), localJournalScope, (layout) => importLayout(layout, records));
  });
}

export async function saveLocalJournal(entry: JournalDraft, spaceId = unfiledSpace.id) {
  const record = makeRecord(entry);
  const { id, attachments } = record;

  await transact([entriesStore, filesStore, spacesStore], "readwrite", (transaction) => {
    const files = transaction.objectStore(filesStore);
    entry.files.forEach((file, index) => files.add(file, attachments[index].path));
    if (spaceId !== unfiledSpace.id) {
      writeSpaceLayout(transaction.objectStore(spacesStore), localJournalScope, (layout) => placeInSpace(layout, id, spaceId));
    }
    return transaction.objectStore(entriesStore).add(record);
  });
}

export async function removeLocalJournal(entry: JournalEntryData) {
  await transact([entriesStore, filesStore, spacesStore], "readwrite", (transaction) => {
    const files = transaction.objectStore(filesStore);
    entry.attachments?.forEach(({ path }) => files.delete(path));
    writeSpaceLayout(transaction.objectStore(spacesStore), localJournalScope, (layout) => placeInSpace(layout, entry.id, unfiledSpace.id));
    return transaction.objectStore(entriesStore).delete(entry.id);
  });
}

export function readLocalJournalFile(path: string): Promise<Blob | undefined> {
  return transact([filesStore], "readonly", (transaction) => transaction.objectStore(filesStore).get(path));
}
