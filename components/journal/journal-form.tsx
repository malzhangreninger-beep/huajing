"use client";

import { useRef, useState } from "react";
import { X, Plus, Paperclip, ImagePlus } from "lucide-react";
import {
  formatAttachmentSize,
  getJournalImageUrl,
  journalImageTypes,
  maxJournalAttachmentBytes,
  maxJournalAttachments,
  maxJournalTextLength,
} from "@/lib/journal-attachments";
import type { JournalEntryData } from "./journal-content";
import { journalMoodFields, journalMoodLabels, maxJournalMoodLength } from "@/lib/journal-mood";
import { ImageTextRecognition } from "@/components/image-text-recognition";
import { JournalImage } from "./journal-image";

interface JournalFormProps {
  onSubmit: (entry: Pick<JournalEntryData, "content" | "tags" | "mood" | "metadata"> & { imageUrl?: string; files: File[] }) => void;
  onCancel: () => void;
  onRemoveFile: (file: File) => void;
  isSubmitting?: boolean;
  error?: string;
}

const suggestedTags = [
  "光影", "色彩", "构图", "静物", "人物", "风景",
  "情绪", "温暖", "时间", "记忆", "梦境",
];

export function JournalForm({ onSubmit, onCancel, onRemoveFile, isSubmitting = false, error }: JournalFormProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showImageLink, setShowImageLink] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [mood, setMood] = useState<number | null>(3);
  const [customMood, setCustomMood] = useState("");
  const moodInput = useRef<HTMLInputElement>(null);
  const isCustomMood = mood === null;
  const isMoodMissing = isCustomMood && !customMood.trim();
  const validatedImageUrl = getJournalImageUrl(imageUrl.trim());
  const isEmpty = !content.trim() && !imageUrl.trim() && !files.length;
  const imageFiles = files.filter((file) => journalImageTypes.includes(file.type));

  function addFiles(selected: File[], imagesOnly = false) {
    const next = [...files];
    const issues = new Set<string>();
    for (const file of selected) {
      if (imagesOnly && !journalImageTypes.includes(file.type)) {
        issues.add(`“${file.name}”无法作为图片显示，请选择 JPEG、PNG、WebP、GIF、AVIF 或 BMP。`);
      } else if (!file.size || file.size > maxJournalAttachmentBytes) {
        issues.add(`“${file.name}”为空文件或超过 6 MB。`);
      } else if (file.name.length > 255 || /[\u0000-\u001f\u007f/\\]/.test(file.name)) {
        issues.add(`“${file.name}”的文件名不受支持。`);
      } else if (next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
        continue;
      } else if (next.length >= maxJournalAttachments) {
        issues.add("一条日志最多添加 8 个附件。");
        break;
      } else {
        next.push(file);
      }
    }
    setFiles(next);
    setFileError([...issues].join(" "));
  }

  const handleAddTag = (tag: string) => {
    const trimmedTag = tag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
    }
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmpty || isSubmitting || isMoodMissing) return;
    if (imageUrl.trim() && !validatedImageUrl) {
      e.currentTarget.querySelector<HTMLInputElement>("#journal-image-url")?.reportValidity();
      return;
    }

    onSubmit({
      content: content.trim(),
      imageUrl: validatedImageUrl,
      files,
      tags,
      ...journalMoodFields(mood, isCustomMood ? customMood : ""),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="canvas-card rounded-xl p-4 sm:p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-foreground">新的灵感记录</h2>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label="关闭表单"
          className="grid size-11 shrink-0 place-items-center rounded-md text-[#5C5448] transition-colors hover:bg-[#E8E2D5]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="mb-6">
        <label htmlFor="journal-content" className="mb-2 block text-sm font-medium text-foreground">
          正文或图片说明（选填）
        </label>
        <textarea
          id="journal-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="记下此刻的灵感"
          maxLength={maxJournalTextLength}
          disabled={isSubmitting}
          className="h-32 w-full resize-y rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-3 text-base text-[#2C2620] placeholder:text-[#5C5448] focus:outline-none focus:ring-2 focus:ring-[#A89E90] sm:px-4"
        />
      </div>

      <div className="mb-6 space-y-3 border-b border-[#A89E90]/40 pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={imageInput}
              type="file"
              aria-label="选择图片文件"
              accept={journalImageTypes.join(",")}
              multiple
              hidden
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []), true);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => imageInput.current?.click()}
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#A89E90] px-3 text-sm font-medium text-[#4A4238] hover:bg-[#F2EEE4] disabled:opacity-50"
            >
              <ImagePlus size={16} aria-hidden="true" />
              添加图片
            </button>
            <button
              type="button"
              aria-expanded={showImageLink}
              aria-controls="journal-image-link"
              disabled={isSubmitting}
              onClick={() => {
                if (showImageLink) setImageUrl("");
                setShowImageLink(!showImageLink);
              }}
              className="min-h-11 px-2 text-sm font-medium text-[#5C5448] underline underline-offset-4"
            >
              {showImageLink ? "移除图片链接" : "添加图片链接"}
            </button>
          </div>
          <div id="journal-image-link" hidden={!showImageLink}>
            {showImageLink && (
            <label className="block text-sm font-medium text-foreground">
              图片链接
              <input
                id="journal-image-url"
                type="url"
                value={imageUrl}
                onChange={(event) => {
                  const value = event.target.value;
                  event.target.setCustomValidity(value.trim() && !getJournalImageUrl(value.trim()) ? "请输入有效的 HTTP 或 HTTPS 图片链接。" : "");
                  setImageUrl(value);
                }}
                placeholder="https://"
                disabled={!showImageLink || isSubmitting}
                className="mt-2 w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-3 text-base text-[#2C2620] focus:outline-none focus:ring-2 focus:ring-[#A89E90]"
              />
            </label>
            )}
          </div>
          {imageFiles.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {imageFiles.map((file) => (
                <JournalImage key={`${file.name}-${file.size}-${file.lastModified}`} file={file} alt={`预览 ${file.name}`} />
              ))}
            </div>
          )}
          <div className="space-y-2">
            <input
              ref={fileInput}
              type="file"
              aria-label="选择附件文件"
              multiple
              hidden
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#A89E90] px-3 text-sm font-medium text-[#4A4238] hover:bg-[#F2EEE4] disabled:opacity-50"
            >
              <Paperclip size={16} aria-hidden="true" />
              添加附件
            </button>
            <span className="ml-2 inline-block text-xs text-[#5C5448]">{files.length}/{maxJournalAttachments} · 单个最多 6 MB</span>
            {!!files.length && (
              <ul aria-label="待上传附件" className="space-y-1">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-md bg-[#F2EEE4] px-3 py-1 text-sm text-[#4A4238]">
                    <span className="min-w-0 flex-1 break-all">{file.name}</span>
                    <span className="shrink-0 text-xs">{formatAttachmentSize(file.size)}</span>
                    <button
                      type="button"
                      title="移除附件"
                      aria-label={`移除 ${file.name}`}
                      disabled={isSubmitting}
                      onClick={() => {
                        onRemoveFile(file);
                        setFiles((current) => current.filter((item) => item !== file));
                        setFileError("");
                      }}
                      className="grid size-11 shrink-0 place-items-center rounded hover:bg-[#E8E2D5] disabled:opacity-50"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {fileError && <p role="alert" className="break-words text-sm text-destructive">{fileError}</p>}
          </div>
          <ImageTextRecognition
            disabled={isSubmitting}
            insertLabel="插入正文"
            insertError={`插入后正文会超过 ${maxJournalTextLength} 字，请先精简识别结果。`}
            onInsert={(text) => {
              const next = content.trim() ? `${content.trimEnd()}\n\n${text}` : text;
              if (next.length > maxJournalTextLength) return false;
              setContent(next);
              return true;
            }}
          />
      </div>

      <fieldset className="mb-6 min-w-0" disabled={isSubmitting}>
        <legend className="mb-3 text-sm font-medium text-[#2C2620]">情绪</legend>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 sm:gap-2">
          {[...journalMoodLabels, "自定义"].map((label, index) => {
            const value = index < journalMoodLabels.length ? index + 1 : null;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={mood === value}
                onClick={() => {
                  setMood(value);
                  if (value === null) requestAnimationFrame(() => moodInput.current?.focus());
                }}
                className={`min-h-11 rounded-lg px-1 text-sm font-medium transition-colors ${
                  mood === value
                    ? "bg-[#6E5945] text-[#FAF7F2]"
                    : "bg-[#F2EEE4] text-[#5C5448] hover:bg-[#E8E2D5]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {isCustomMood && (
          <input
            ref={moodInput}
            type="text"
            aria-label="自定义情绪"
            value={customMood}
            onChange={(event) => setCustomMood(event.target.value)}
            placeholder="例如：释然、惆怅、充满期待"
            maxLength={maxJournalMoodLength}
            required
            className="mt-2 min-h-11 w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 text-base text-[#2C2620] placeholder:text-[#5C5448] focus:outline-none focus:ring-2 focus:ring-[#A89E90]"
          />
        )}
      </fieldset>

      {/* Tags */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-foreground mb-2">
          标签
        </label>
        <div className="flex flex-wrap gap-2 mb-3">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#F2EEE4] px-3 text-sm text-[#4A4238]"
            >
              <span className="min-w-0 break-all">{tag}</span>
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`移除标签 ${tag}`}
                className="grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:text-destructive"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTag(tagInput);
              }
            }}
            placeholder="输入标签后按回车"
            className="min-w-0 flex-1 rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-base text-[#2C2620] placeholder:text-[#5C5448] focus:outline-none focus:ring-2 focus:ring-[#A89E90]"
          />
          <button
            type="button"
            onClick={() => handleAddTag(tagInput)}
            disabled={!tagInput.trim()}
            aria-label="添加标签"
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#A89E90] bg-[#F2EEE4] text-[#4A4238] transition-colors hover:bg-[#E8E2D5] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Suggested Tags */}
        <div className="mt-3">
          <p className="text-xs text-muted-foreground mb-2">快速添加：</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedTags
              .filter((tag) => !tags.includes(tag))
              .slice(0, 8)
              .map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddTag(tag)}
                  className="min-h-9 rounded-full bg-[#F2EEE4] px-2.5 text-sm text-[#5C5448] transition-colors hover:bg-[#E8E2D5]"
                >
                  + {tag}
                </button>
              ))}
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="min-h-11 px-4 text-sm text-[#5C5448] transition-colors hover:text-[#2C2620]"
        >
          取消
        </button>
        <button
          type="submit"
          disabled={isEmpty || isSubmitting || isMoodMissing}
          className="min-h-11 rounded-lg bg-[#6E5945] px-5 text-sm font-medium text-[#FAF7F2] transition-colors hover:bg-[#5C4937] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "保存中..." : "保存记录"}
        </button>
      </div>
    </form>
  );
}
