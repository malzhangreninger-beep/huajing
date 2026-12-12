"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Folder, FolderPlus, Inbox, Pencil, Trash2, X } from "lucide-react";
import { maxSpaceNameLength, spaceHref, unfiledSpace, type CollectionSpace, type SpaceAction } from "@/lib/collection-spaces";

const iconButton = "grid size-10 shrink-0 place-items-center rounded-md text-[#5C5448] hover:bg-[#E8E2D5] hover:text-[#2C2620] disabled:opacity-50";
export const spacePrimaryButton = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#6E5945] px-3 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#5C4937] disabled:opacity-50 sm:px-4";
const secondaryButton = "min-h-11 rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C2620] hover:bg-[#E8E2D5] disabled:opacity-50";

type CollectionKind = "素材" | "作品";

export function SpacesList({ basePath, kind, spaces, counts, onRename, onRemove }: {
  basePath: string;
  kind: CollectionKind;
  spaces: CollectionSpace[];
  counts: Map<string, number>;
  onRename: (space: CollectionSpace) => void;
  onRemove: (space: CollectionSpace) => void;
}) {
  return (
    <ul aria-label="空间列表" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[...spaces, unfiledSpace].map((space) => {
        const isUnfiled = space.id === unfiledSpace.id;
        const Icon = isUnfiled ? Inbox : Folder;
        return (
          <li key={space.id} className="canvas-card flex min-w-0 flex-wrap items-center justify-end gap-x-1 rounded-lg p-2 sm:gap-x-2">
            <Link href={spaceHref(basePath, space.id)} className="flex min-h-14 min-w-32 flex-1 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-[#F5F1E8]">
              <Icon size={20} aria-hidden="true" className="shrink-0 text-[#6E5945]" />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-[#2C2620] [overflow-wrap:anywhere]">{space.name}</h2>
                <p className="text-xs text-[#5C5448]">{counts.get(space.id) ?? 0} {kind === "素材" ? "条素材" : "件作品"}</p>
              </div>
              <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-[#5C5448]" />
            </Link>
            {!isUnfiled && (
              <div className="flex shrink-0">
                <button type="button" title="空间改名" aria-label={`空间改名：${space.name}`} className={iconButton} onClick={() => onRename(space)}>
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button type="button" title="删除空间" aria-label={`删除空间：${space.name}`} className={iconButton} onClick={() => onRemove(space)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function SpaceDialog({ title, children, busy, onClose, wide = false }: {
  title: string;
  children: ReactNode;
  busy: boolean;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="collection-space-dialog-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }} className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-md"} overflow-y-auto rounded-lg border border-[#A89E90] bg-[#F5F1E8] p-4 text-[#2C2620] backdrop:bg-black/40 sm:p-5`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="collection-space-dialog-title" className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{title}</h2>
        <button type="button" title="关闭" aria-label="关闭" className={iconButton} disabled={busy} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function SpaceActionDialog({ action, kind, spaces, onSave, onClose }: {
  action: SpaceAction;
  kind: CollectionKind;
  spaces: CollectionSpace[];
  onSave: (value: string) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(action.kind === "rename" ? action.space.name : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = { create: "新建空间", rename: "空间改名", remove: "删除空间", move: `移动${kind}` }[action.kind];
  const isNaming = action.kind === "create" || action.kind === "rename";

  return (
    <SpaceDialog title={title} busy={busy} onClose={onClose}>
      <form className="space-y-4" onSubmit={async (event) => {
        event.preventDefault();
        if (busy || (action.kind !== "remove" && !value.trim())) return;
        setBusy(true);
        setError("");
        try { await onSave(value.trim()); }
        catch (error) {
          setError(error instanceof Error && !(error instanceof DOMException) ? error.message : "操作失败，请重试。");
          setBusy(false);
        }
      }}>
        {isNaming && (
          <label className="block text-sm font-medium">
            空间名称
            <input value={value} onChange={(event) => setValue(event.target.value)} maxLength={maxSpaceNameLength} required disabled={busy} className="mt-2 block min-h-11 w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 text-base" />
          </label>
        )}
        {action.kind === "move" && (
          <label className="block text-sm font-medium">
            移到空间
            <select value={value} onChange={(event) => setValue(event.target.value)} required disabled={busy} className="mt-2 block min-h-11 w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 text-base">
              <option value="" disabled>选择空间</option>
              {[...spaces, unfiledSpace].filter((space) => space.id !== action.from).map((space) => <option key={space.id} value={space.id}>{space.name}</option>)}
            </select>
          </label>
        )}
        {action.kind === "remove" && <p className="text-sm text-[#5C5448] [overflow-wrap:anywhere]">删除「{action.space.name}」后，其中的{kind}将移到「未分类」。</p>}
        {error && <p role="alert" className="text-sm text-[#8B312B]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#C8C2B8] pt-3">
          <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>取消</button>
          <button type="submit" disabled={busy || (action.kind !== "remove" && !value.trim())} className={spacePrimaryButton}>
            {action.kind === "create" && <FolderPlus size={16} aria-hidden="true" />}
            {busy ? "处理中" : { create: "创建空间", rename: "保存名称", remove: "确认删除", move: `移动${kind}` }[action.kind]}
          </button>
        </div>
      </form>
    </SpaceDialog>
  );
}
