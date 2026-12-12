"use client";

import { useState } from "react";
import { Download, FolderInput, Trash2, Tag, Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatAttachmentSize, journalAttachmentBucket, type JournalAttachment } from "@/lib/journal-attachments";
import { readLocalJournalFile } from "@/lib/local-journal";
import { loginEnabled } from "@/lib/login-mode";
import { journalMoodLabels } from "@/lib/journal-mood";
import type { JournalEntryData } from "./journal-content";
import { JournalImage } from "./journal-image";

interface JournalEntryProps {
  entry: JournalEntryData;
  onDelete: () => void;
  onMove?: () => void;
}

const moodColors = [
  "",
  "bg-gray-500",
  "bg-blue-500",
  "bg-teal-500",
  "bg-amber-500",
  "bg-rose-500",
];

export function JournalEntry({ entry, onDelete, onMove }: JournalEntryProps) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");

  async function downloadAttachment(attachment: JournalAttachment) {
    setDownloading(attachment.path);
    setDownloadError("");
    try {
      if (!loginEnabled) {
        const file = await readLocalJournalFile(attachment.path);
        if (!file) throw new Error("附件不存在");
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = attachment.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
        return;
      }
      const { data, error } = await createClient().storage.from(journalAttachmentBucket)
        .createSignedUrl(attachment.path, 60, { download: attachment.name });
      if (error) throw error;
      window.location.assign(data.signedUrl);
    } catch {
      setDownloadError(loginEnabled ? "附件下载失败，请确认已登录后重试。" : "本地附件下载失败。");
    } finally {
      setDownloading(null);
    }
  }

  const formatTime = (date: string) => {
    return new Intl.DateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(date));
  };

  const mood = entry.mood ?? 0;
  const customMood = entry.metadata?.custom_mood;
  const moodLabel = journalMoodLabels[mood - 1] ?? (typeof customMood === "string" ? customMood.trim() : "");
  const firstFeedback = entry.journal_feedbacks?.[0];
  const imageUrls = entry.image_urls?.filter(Boolean) ?? [];
  const imageAttachments = entry.attachments?.filter(({ imageType }) => imageType) ?? [];
  const imageCount = imageUrls.length + imageAttachments.length;

  return (
    <article className="group canvas-card min-w-0 rounded-xl p-4 transition-colors hover:border-primary/30 sm:p-5">
      <div className="flex items-start justify-between mb-4">
        <div className="flex min-h-11 min-w-0 flex-wrap items-center gap-2">
          <time className="text-sm text-muted-foreground">
            {formatTime(entry.created_at)}
          </time>
          {moodLabel && (
            <>
              <span className="text-border">·</span>
              <div className="flex min-w-0 items-start gap-1.5">
                <Heart aria-hidden="true" className={`mt-0.5 size-3.5 shrink-0 rounded-full p-0.5 text-white ${moodColors[mood] || "bg-[#6E5945]"}`} />
                <span className="min-w-0 break-words text-xs text-[#5C5448]">
                  {moodLabel}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="flex shrink-0">
          {onMove && (
            <button type="button" onClick={onMove} title="移动素材" aria-label="移动素材" className="grid size-11 place-items-center rounded-md text-[#5C5448] hover:bg-[#E8E2D5]">
              <FolderInput size={17} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            className="grid size-11 shrink-0 place-items-center rounded-md text-[#5C5448] transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label="删除记录"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {imageCount > 0 && (
        <div className={`mb-4 grid gap-2 ${imageCount > 1 ? "grid-cols-2" : ""}`}>
          {imageUrls.map((url, index) => (
            <JournalImage key={`${url}-${index}`} url={url} alt={`日志附图 ${index + 1}`} />
          ))}
          {imageAttachments.map((attachment) => (
            <JournalImage key={attachment.path} attachment={attachment} alt={attachment.name} />
          ))}
        </div>
      )}

      {entry.content?.trim() && (
        <p className="mb-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
          {entry.content}
        </p>
      )}

      {firstFeedback && (
        <p className="mt-2 mb-4 text-[0.85rem] italic leading-relaxed text-[#a09173]">
          ✦ {firstFeedback.content}
        </p>
      )}

      {!!entry.attachments?.length && (
        <div className="mb-4">
          <ul aria-label="日志附件" className="space-y-1">
            {entry.attachments.map((attachment, index) => (
              <li key={`${attachment.path}-${index}`}>
                <button
                  type="button"
                  title="下载附件"
                  aria-label={`下载 ${attachment.name}`}
                  onClick={() => void downloadAttachment(attachment)}
                  disabled={downloading !== null}
                  className="flex min-h-11 w-full items-center gap-2 rounded-md bg-[#F2EEE4] px-3 py-2 text-left text-sm text-[#4A4238] hover:bg-[#E8E2D5] disabled:opacity-50"
                >
                  <Download size={16} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 break-all">{attachment.name}</span>
                  <span className="shrink-0 text-xs">{formatAttachmentSize(attachment.size)}</span>
                </button>
              </li>
            ))}
          </ul>
          {downloadError && <p role="alert" className="mt-2 text-sm text-destructive">{downloadError}</p>}
        </div>
      )}

      {entry.tags?.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <Tag className="w-3.5 h-3.5 text-muted-foreground" />
          {entry.tags.map((tag) => (
            <span
              key={tag}
              className="max-w-full break-all rounded-full bg-[#F2EEE4] px-2 py-0.5 text-xs text-[#5C5448]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
