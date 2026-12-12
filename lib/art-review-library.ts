import { unfiledSpace, type SpaceLayout } from "./collection-spaces";
import { getJournalImageUrl, journalAttachmentBucket } from "./journal-attachments";
import { listJournalSpaces, listLocalJournalEntries, localJournalScope, readLocalJournalFile } from "./local-journal";
import { artworkImageTypes, getArtworkTitle, listArtworks, listPortfolioSpaces } from "./local-portfolio";
import { loginEnabled } from "./login-mode";
import { createClient } from "./supabase/client";
import { reviewBatchImages, reviewBatchItems, reviewImageChars, type ReviewMaterial } from "./art-review-contract";
import type { JournalEntryData } from "@/components/journal/journal-content";

type ReviewImage = (signal: AbortSignal) => Promise<Blob | undefined>;
export type ReviewItem = { id: string; title: string; source: ReviewMaterial["source"]; space: string; text: string; images: ReviewImage[]; unsupported: number; photos?: ReviewItem[] };
export type ReviewGroup = { key: string; name: string; items: ReviewItem[] };
export type ReviewCollection = { name: string; groups: ReviewGroup[]; error?: boolean };

function groupItems<T extends { id: string }>(prefix: string, records: T[], layout: SpaceLayout, map: (item: T, space: string) => ReviewItem) {
  const groups = new Map([...layout.spaces, unfiledSpace].map(({ id, name }) => [id, { key: `${prefix}:${id}`, name, items: [] as ReviewItem[] }]));
  for (const record of records) {
    const group = groups.get(layout.assignments[record.id]) ?? groups.get(unfiledSpace.id)!;
    group.items.push(map(record, group.name));
  }
  return [...groups.values()];
}

async function loadJournal() {
  if (!loginEnabled) return Promise.all([listLocalJournalEntries(), listJournalSpaces(localJournalScope)]);
  const client = createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) throw new Error("请登录后读取云端素材");
  const entries: JournalEntryData[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await client.from("journals").select("id,content,tags,image_urls,attachments,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).order("id").range(offset, offset + 199);
    if (error) throw error;
    entries.push(...(data as JournalEntryData[]));
    if (data.length < 200) break;
  }
  return [entries, await listJournalSpaces(`account:${user.id}`)] as const;
}

export async function readReviewLibrary(): Promise<ReviewCollection[]> {
  const [portfolio, journal] = await Promise.allSettled([Promise.all([listArtworks(), listPortfolioSpaces()]), loadJournal()]);
  return [
    { name: "我的作品", error: portfolio.status === "rejected", groups: portfolio.status === "fulfilled" ? groupItems("art", ...portfolio.value, (work, space) => ({
      id: `art:${work.id}`, title: getArtworkTitle(work), source: "原创作品", space, text: work.notes,
      images: artworkImageTypes.includes(work.image.type) ? [async () => work.image] : [],
      unsupported: artworkImageTypes.includes(work.image.type) ? 0 : 1,
    })) : [] },
    { name: "灵感积累", error: journal.status === "rejected", groups: journal.status === "fulfilled" ? groupItems("journal", ...journal.value, (entry, space) => {
      const attachments = entry.attachments ?? [];
      const files = attachments.filter((item) => item.imageType);
      const record: ReviewItem = {
        id: `journal:${entry.id}`, title: entry.content?.trim().split(/\s*\n/)[0].slice(0, 60) || attachments[0]?.name.slice(0, 60) || "图片素材",
        source: "灵感素材", space, text: [entry.content, entry.tags?.length ? `标签：${entry.tags.join("、")}` : ""].filter(Boolean).join("\n"),
        images: [
          ...files.map(({ path }): ReviewImage => async () => {
            if (!loginEnabled) return readLocalJournalFile(path);
            const { data } = await createClient().storage.from(journalAttachmentBucket).download(path);
            return data ?? undefined;
          }),
          ...(entry.image_urls ?? []).filter((url) => getJournalImageUrl(url)).map((url): ReviewImage => async (signal) => {
            // 仅由浏览器读取允许跨域的图片，不让服务器访问任意外链。
            const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) });
            if (response.ok && response.headers.get("content-type")?.startsWith("image/") && Number(response.headers.get("content-length")) <= 20 * 1024 * 1024) return response.blob();
            await response.body?.cancel();
          }),
        ],
        unsupported: attachments.filter((item) => !item.imageType).length,
      };
      // 旧对话仍可引用整条记录；新选择则按附件标识读取单张，不改写原记录。
      if (record.images.length > 1) {
        record.photos = record.images.map((load, index) => {
          const file = files[index];
          return {
            ...record,
            id: `${record.id}:${file ? `file:${file.path}` : `url:${index - files.length}`}`,
            title: `第 ${index + 1} 张 · ${file?.name || entry.content?.trim() || "外链图片"}`.slice(0, 80),
            images: [load], unsupported: 0,
          };
        });
      }
      return record;
    }) : [] },
  ];
}

export async function compressImage(load: ReviewImage, signal: AbortSignal, sizes = [1280, 960, 640, 480]) {
  try {
    signal.throwIfAborted();
    const blob = await load(signal);
    if (!blob?.size || blob.size > 20 * 1024 * 1024 || blob.type === "image/svg+xml") return;
    signal.throwIfAborted();
    const bitmap = await createImageBitmap(blob);
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) return;
      for (const size of sizes) {
        const scale = Math.min(1, size / Math.max(bitmap.height, bitmap.width));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const encoded = canvas.toDataURL("image/jpeg", 0.8);
        if (encoded.length <= reviewImageChars) return encoded;
      }
    } finally { bitmap.close(); }
  } catch { signal.throwIfAborted(); }
}

export async function prepareMaterials(items: ReviewItem[], signal: AbortSignal) {
  const batches: ReviewMaterial[][] = [];
  let batch: ReviewMaterial[] = [];
  let imageCount = 0;
  for (const [index, item] of items.entries()) {
    signal.throwIfAborted();
    const images: string[] = [];
    for (const load of item.images.slice(0, reviewBatchImages)) {
      const image = await compressImage(load, signal);
      if (image) images.push(image);
    }
    if (batch.length >= reviewBatchItems || imageCount + images.length > reviewBatchImages) {
      batches.push(batch); batch = []; imageCount = 0;
    }
    batch.push({ label: `${item.source === "原创作品" ? "作品" : "素材"} ${index + 1}：${item.title}`.slice(0, 180), source: item.source, space: item.space, text: item.text.slice(0, 5400), images, unavailable: Math.min(32, item.images.length - images.length + item.unsupported) });
    imageCount += images.length;
  }
  if (batch.length) batches.push(batch);
  return batches;
}
