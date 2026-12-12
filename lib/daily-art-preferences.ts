import { readArtPalette } from "./daily-art";
import { journalAttachmentBucket, type JournalAttachment } from "./journal-attachments";
import { listLocalJournalEntries, readLocalJournalFile } from "./local-journal";
import { artworkImageTypes, listArtworks } from "./local-portfolio";
import { loginEnabled } from "./login-mode";
import { createClient } from "./supabase/client";

async function readJournalPreferences(signal: AbortSignal) {
  if (!loginEnabled) return listLocalJournalEntries();
  const client = createClient();
  const { data, error } = await client.from("journals").select("content,tags,attachments")
    .order("created_at", { ascending: false }).limit(24).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as { content: string; tags: string[]; attachments: JournalAttachment[] | null }[];
}

async function readJournalPalette(attachment: JournalAttachment) {
  if (!loginEnabled) {
    const blob = await readLocalJournalFile(attachment.path);
    return blob ? readArtPalette(blob) : undefined;
  }
  const { data } = await createClient().storage.from(journalAttachmentBucket).download(attachment.path);
  return data ? readArtPalette(data) : undefined;
}

export async function readDailyArtPreferences(signal: AbortSignal) {
  const [journalResult, portfolioResult] = await Promise.allSettled([readJournalPreferences(signal), listArtworks()]);
  signal.throwIfAborted();
  const entries = journalResult.status === "fulfilled" ? journalResult.value.slice(0, 24) : [];
  const artworks = portfolioResult.status === "fulfilled" ? portfolioResult.value.slice(0, 12) : [];
  const texts = [
    ...entries.flatMap((entry) => [
      { text: (entry.tags ?? []).join(" "), weight: 3 },
      { text: entry.content ?? "", weight: 1 },
    ]),
    ...artworks.map((artwork) => ({ text: `${artwork.title} ${artwork.notes}`, weight: 2 })),
  ];
  // 只采样近期上传的图片，不主动访问日志里的外部链接。
  const imageAttachments = entries.flatMap((entry) =>
    (entry.attachments ?? []).filter((item) => item.imageType).slice(0, 1),
  ).slice(0, 3);
  const results = await Promise.allSettled([
    ...imageAttachments.map(readJournalPalette),
    ...artworks.filter((artwork) => artworkImageTypes.includes(artwork.image.type)).slice(0, 3).map((artwork) => readArtPalette(artwork.image)),
  ]);
  signal.throwIfAborted();
  return { texts, palettes: results.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []) };
}
