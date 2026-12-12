"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { journalAttachmentBucket, journalImageTypes, type JournalAttachment } from "@/lib/journal-attachments";
import { readLocalJournalFile } from "@/lib/local-journal";
import { loginEnabled } from "@/lib/login-mode";
import { createClient } from "@/lib/supabase/client";

type JournalImageProps = { alt: string } & (
  | { url: string }
  | { file: File }
  | { attachment: JournalAttachment }
);

async function loadImageFile(attachment: JournalAttachment) {
  if (!loginEnabled) return readLocalJournalFile(attachment.path);
  const { data, error } = await createClient().storage.from(journalAttachmentBucket).download(attachment.path);
  if (error) throw error;
  return data;
}

export function JournalImage(props: JournalImageProps) {
  const { alt } = props;
  const file = "file" in props ? props.file : undefined;
  const attachment = "attachment" in props ? props.attachment : undefined;
  const directUrl = "url" in props ? props.url : undefined;
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!file && !attachment) return;
    let cancelled = false;
    let objectUrl: string | undefined;

    async function load() {
      try {
        const blob = file ?? (attachment && await loadImageFile(attachment));
        if (cancelled) return;
        const type = file?.type ?? attachment?.imageType;
        if (!blob || !type || !journalImageTypes.includes(type)) throw new Error("无法显示图片");
        objectUrl = URL.createObjectURL(blob.slice(0, blob.size, type));
        setSource(objectUrl);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, attachment]);

  const src = directUrl ?? source;
  return (
    <div className="grid aspect-[4/3] min-w-0 place-items-center overflow-hidden rounded-lg border border-[#C8C2B8] bg-[#F2EEE4]">
      {failed ? (
        <div className="flex flex-col items-center gap-2 p-3 text-center text-sm text-[#5C5448]">
          <ImageOff size={20} aria-hidden="true" />
          图片无法显示
        </div>
      ) : src ? (
        // 图像可能来自浏览器文件或任意外部图片链接。
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" onError={() => setFailed(true)} />
      ) : (
        <span className="text-sm text-[#5C5448]">正在加载图片</span>
      )}
    </div>
  );
}
