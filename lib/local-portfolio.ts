import { emptySpaceLayout, importLayout, placeInSpace, unfiledSpace, writeSpaceLayout, type ImportFile, type SpaceLayout } from "./collection-spaces";

const storeName = "artworks";
const spacesStore = "spaces";
const spacesKey = "local";

export const artworkImageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"];
export const maxArtworkImageBytes = 20 * 1024 * 1024;
export const maxArtworkTitleLength = 80;
export const maxArtworkNotesLength = 3000;

export interface Artwork {
  id: string;
  title: string;
  notes: string;
  image: Blob;
  imageName: string;
  createdAt: string;
}

export function getArtworkTitle(artwork: Artwork) {
  return artwork.title || "未命名作品";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("huajing-portfolio", 2);
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) request.result.createObjectStore(storeName, { keyPath: "id" });
      if (oldVersion < 2) request.result.createObjectStore(spacesStore);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transact<T>(stores: string[], mode: IDBTransactionMode, run: (transaction: IDBTransaction) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(stores, mode);
      transaction.onabort = () => reject(transaction.error ?? new Error("作品存储操作已中断"));
      try {
        const request = run(transaction);
        transaction.oncomplete = () => resolve(request.result);
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

export async function listArtworks() {
  const artworks: Artwork[] = await transact([storeName], "readonly", (transaction) => transaction.objectStore(storeName).getAll());
  return artworks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listPortfolioSpaces(): Promise<SpaceLayout> {
  return (await transact([spacesStore], "readonly", (transaction) => transaction.objectStore(spacesStore).get(spacesKey))) ?? emptySpaceLayout;
}

export async function changePortfolioSpaces(update: (layout: SpaceLayout) => SpaceLayout) {
  let updateError: unknown;
  try {
    await transact([spacesStore], "readwrite", (transaction) =>
      writeSpaceLayout(transaction.objectStore(spacesStore), spacesKey, update, (error) => { updateError = error; }));
  } catch (error) {
    throw updateError ?? error;
  }
}

export async function importArtworks(rows: ImportFile[]) {
  const records = rows.map(({ file, space, text }) => {
    if (!file.size || file.size > maxArtworkImageBytes) throw new Error("作品大小不符合要求");
    const artwork: Artwork = {
      id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, "").slice(0, maxArtworkTitleLength),
      notes: text.slice(0, maxArtworkNotesLength), image: file, imageName: file.name, createdAt: new Date().toISOString(),
    };
    return { artwork, id: artwork.id, space };
  });
  await transact([storeName, spacesStore], "readwrite", (transaction) => {
    for (const { artwork } of records) transaction.objectStore(storeName).add(artwork);
    return writeSpaceLayout(transaction.objectStore(spacesStore), spacesKey, (layout) => importLayout(layout, records));
  });
}

type ArtworkFields = Pick<Artwork, "title" | "notes" | "image" | "imageName">;

function createArtwork(fields: ArtworkFields, previous?: Artwork): Artwork {
  const title = fields.title.trim();
  if (title.length > maxArtworkTitleLength || fields.notes.length > maxArtworkNotesLength ||
      (!artworkImageTypes.includes(fields.image.type) && fields.image !== previous?.image) || !fields.image.size || fields.image.size > maxArtworkImageBytes) {
    throw new Error("作品名称、创作说明或图片不符合要求");
  }
  return {
    ...fields,
    title,
    notes: fields.notes.trim(),
    id: previous?.id ?? crypto.randomUUID(),
    createdAt: previous?.createdAt ?? new Date().toISOString(),
  };
}

export async function saveArtworks(fields: ArtworkFields[], previous?: Artwork, spaceId = unfiledSpace.id) {
  if (!fields.length || (previous && fields.length !== 1)) throw new Error("作品数量不符合要求");
  const artworks = fields.map((item) => createArtwork(item, previous));
  await transact([storeName, spacesStore], "readwrite", (transaction) => {
    const store = transaction.objectStore(storeName);
    if (previous) return store.put(artworks[0]);
    if (spaceId !== unfiledSpace.id) {
      writeSpaceLayout(transaction.objectStore(spacesStore), spacesKey, (layout) =>
        artworks.reduce((current, artwork) => placeInSpace(current, artwork.id, spaceId), layout));
    }
    for (const artwork of artworks.slice(1)) store.add(artwork);
    return store.add(artworks[0]);
  });
  return artworks;
}

export async function deleteArtwork(id: string) {
  await transact([storeName, spacesStore], "readwrite", (transaction) => {
    writeSpaceLayout(transaction.objectStore(spacesStore), spacesKey, (layout) => placeInSpace(layout, id, unfiledSpace.id));
    return transaction.objectStore(storeName).delete(id);
  });
}
