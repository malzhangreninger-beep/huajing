export const journalAttachmentBucket = "journal-attachments";
export const maxJournalAttachments = 8;
export const maxJournalAttachmentBytes = 6 * 1024 * 1024;
export const maxJournalTextLength = 5000;
export const journalImageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"];

export interface JournalAttachment {
  path: string;
  name: string;
  size: number;
  imageType?: string;
}

export function getJournalImageUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function isOwnedJournalAttachment(path: string, userId: string) {
  const segments = path.split("/");
  return segments.length === 2 &&
    segments[0] === userId &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(segments[1]);
}

export function formatAttachmentSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
