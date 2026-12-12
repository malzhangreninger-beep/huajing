import { createClient } from "@/lib/supabase/client";
import { journalAttachmentBucket, journalImageTypes, type JournalAttachment } from "./journal-attachments";

export async function uploadJournalAttachments(files: File[], uploaded: Map<File, JournalAttachment>) {
  if (!files.length) return [];

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("请登录后再上传附件。");

  const bucket = supabase.storage.from(journalAttachmentBucket);
  for (const file of files) {
    if (uploaded.get(file)?.path.startsWith(`${user.id}/`)) continue;

    const path = `${user.id}/${crypto.randomUUID()}`;
    const { error } = await bucket.upload(path, file, {
      contentType: "application/octet-stream",
      upsert: false,
    });
    if (error) {
      const needsSetup = /bucket.*not found/i.test(error.message);
      throw new Error(needsSetup
        ? "附件存储尚未配置，请先应用数据库迁移。"
        : `“${file.name}”上传失败，请重试。`);
    }
    uploaded.set(file, {
      path,
      name: file.name,
      size: file.size,
      ...(journalImageTypes.includes(file.type) && { imageType: file.type }),
    });
  }

  return files.map((file) => uploaded.get(file)!);
}

export function discardJournalUploads(uploaded: Map<File, JournalAttachment>, files: File[] = [...uploaded.keys()]) {
  const paths = files.flatMap((file) => {
    const attachment = uploaded.get(file);
    uploaded.delete(file);
    return attachment ? [attachment.path] : [];
  });
  if (!paths.length) return;
  void createClient().storage.from(journalAttachmentBucket).remove(paths).then(({ error }) => {
    if (error) console.error("清理未保存附件失败:", error.message);
  });
}
