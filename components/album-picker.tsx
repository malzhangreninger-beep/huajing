"use client";

import { Images } from "lucide-react";

export function AlbumPicker({ onSelect, disabled, multiple = true, label = "从相册多选", inputLabel = "选择图片文件" }: {
  onSelect: (files: File[]) => void; disabled: boolean; multiple?: boolean; label?: string; inputLabel?: string;
}) {
  return (
    <label className="relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-lg bg-[#6E5945] px-3 py-2 text-sm font-medium text-white hover:bg-[#554434] focus-within:ring-2 focus-within:ring-[#A89E90] has-disabled:opacity-50">
      <Images size={18} aria-hidden />{label}
      {/* 直接点按原生图片输入，不指定摄像头，保留系统相册的多选能力。 */}
      <input type="file" aria-label={inputLabel} accept="image/*" multiple={multiple} disabled={disabled}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) onSelect(files);
        }} />
    </label>
  );
}
