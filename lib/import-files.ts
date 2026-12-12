import { compressImage } from "./art-review-library";
import { sortBatchSize, sortResultSchema, type SortRequest } from "./art-review-contract";
import { spaceKey, unfiledSpace, type ImportFile, type SpaceLayout } from "./collection-spaces";
import { journalImageTypes, maxJournalAttachmentBytes } from "./journal-attachments";
import { readLocalJournalFile } from "./local-journal";
import { maxArtworkImageBytes, type Artwork } from "./local-portfolio";
import type { JournalEntryData } from "@/components/journal/journal-content";

export const importLimit = 48;
export type ImportRow = ImportFile & { preview?: string };
export type ImportLibrary = { kind: "作品"; items: Artwork[] } | { kind: "素材"; items: JournalEntryData[] };

async function documentPreview(file: File): Promise<{ text: string; preview?: string }> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
    const task = pdf.getDocument({ data: await file.arrayBuffer(), maxImageSize: 16_000_000 });
    try {
      const page = await (await task.promise).getPage(1);
      const text = (await page.getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ");
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 512 / Math.max(width, height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      return { text, preview: canvas.toDataURL("image/jpeg", 0.74) };
    } finally {
      await task.destroy();
    }
  }
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const path = "word/document.xml";
    const xml = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => entry.name === path && entry.originalSize < 4_000_000,
    })[path];
    if (xml) {
      const doc = new DOMParser().parseFromString(strFromU8(xml), "application/xml");
      return { text: Array.from(doc.getElementsByTagNameNS("*", "t"), (node) => node.textContent).join(" ") };
    }
  }
  if (/\.(txt|md|csv|json|srt|log|tsv)$/i.test(file.name) || file.type === "text/plain") {
    return { text: await file.slice(0, 16_384).text() };
  }
  return { text: "" };
}

export async function prepareFile(file: File, kind: ImportLibrary["kind"], signal: AbortSignal): Promise<ImportRow> {
  const max = kind === "作品" ? maxArtworkImageBytes : maxJournalAttachmentBytes;
  if (!file.size || file.size > max) throw new Error(`空文件或超过 ${max / 1024 / 1024} MB`);
  if (!file.name.trim() || file.name.length > 255) throw new Error("文件名无效");
  const space = unfiledSpace.name;
  if (journalImageTypes.includes(file.type)) {
    const preview = await compressImage(async () => file, signal, [640, 480, 320]);
    if (!preview) throw new Error("无法读取图片");
    return { file, space, text: "", preview };
  }
  // 加密文档和不支持预览的格式仍可保存原件，只根据名称和类型归类。
  const doc = await documentPreview(file).catch(() => ({ text: "" }));
  const preview = "preview" in doc ? doc.preview : undefined;
  return { file, space, text: doc.text.trim().slice(0, 1200), preview };
}

function examples(library: ImportLibrary, layout: SpaceLayout) {
  type Example = { text: string; image?: () => Promise<Blob | undefined> };
  const samples = new Map<string, Example[]>();
  for (const item of library.items) {
    const id = layout.assignments[item.id];
    if (!id) continue;
    const group = samples.get(id) ?? [];
    if (group.length >= 3) continue;
    if ("image" in item) {
      group.push({ text: [item.title || item.imageName, item.notes].join(" "), image: journalImageTypes.includes(item.image.type) ? async () => item.image : undefined });
    } else {
      const attachment = item.attachments?.find((entry) => entry.imageType);
      group.push({
        text: [item.tags?.join(" "), item.content, item.attachments?.[0]?.name].filter(Boolean).join(" "),
        image: attachment ? () => readLocalJournalFile(attachment.path) : undefined,
      });
    }
    samples.set(id, group);
  }
  return samples;
}

async function context(library: ImportLibrary, layout: SpaceLayout, includeSamples: boolean, signal: AbortSignal) {
  const samples = includeSamples ? examples(library, layout) : undefined;
  const spaces: SortRequest["spaces"] = layout.spaces.map(({ id, name }) => ({
    name, sample: samples?.get(id)?.map((item) => item.text.slice(0, 96)).join(" / "),
  }));
  const sheets: string[] = [];
  if (!samples) return { spaces, sheets };
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 576;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { spaces, sheets };
  let count = 0;
  for (const [index, space] of layout.spaces.entries()) {
    signal.throwIfAborted();
    const load = samples.get(space.id)?.find((item) => item.image)?.image;
    if (!load) continue;
    const blob = await load().catch(() => undefined);
    if (!blob) continue;
    const bitmap = await createImageBitmap(blob).catch(() => undefined);
    if (!bitmap) continue;
    if (!count) {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const x = (count % 4) * 192, y = Math.floor(count / 4) * 192;
    const scale = 162 / Math.max(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, x, y + 24, bitmap.width * scale, bitmap.height * scale);
    bitmap.close();
    ctx.font = "bold 20px sans-serif";
    ctx.fillStyle = "black";
    ctx.fillText(String(index + 1), x, y + 20);
    if (++count === 12) {
      sheets.push(canvas.toDataURL("image/jpeg", 0.65));
      count = 0;
      if (sheets.length === 3) break;
    }
  }
  if (count) sheets.push(canvas.toDataURL("image/jpeg", 0.65));
  return { spaces, sheets };
}

export async function classifyFiles(rows: ImportRow[], library: ImportLibrary, layout: SpaceLayout,
  includeSamples: boolean, code: string, signal: AbortSignal, progress: (message: string) => void) {
  const { spaces, sheets } = await context(library, layout, includeSamples, signal);
  const results: ImportRow[] = [];
  for (let i = 0; i < rows.length; i += sortBatchSize) {
    signal.throwIfAborted();
    progress(`正在分类 · 第 ${i / sortBatchSize + 1} / ${Math.ceil(rows.length / sortBatchSize)} 批`);
    const batch = rows.slice(i, i + sortBatchSize);
    const input: SortRequest = {
      mode: "classify", kind: library.kind, spaces, sheets,
      files: batch.map(({ file, text, preview }) => ({ name: file.name, type: file.type, text, image: preview })),
    };
    const response = await fetch("/api/art-review", {
      method: "POST", signal, body: JSON.stringify(input),
      headers: { "Content-Type": "application/json", ...(code && { "X-Art-Review-Code": code }) },
    });
    const data = await response.json().catch(() => null);
    const result = sortResultSchema.safeParse(data);
    if (!response.ok || !result.success || result.data.spaces.length !== batch.length) {
      throw new Error(data?.error || "分类不完整，请重试或手动选择空间。");
    }
    result.data.spaces.forEach((name, index) => {
      const existing = spaces.find((space) => spaceKey(space.name) === spaceKey(name));
      if (!existing) spaces.push({ name });
      results.push({ ...batch[index], space: existing?.name ?? name });
    });
  }
  return results;
}
