"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, Folder, X } from "lucide-react";
import { Photo, PhotoPreview } from "@/components/photo-preview";
import type { ReviewCollection, ReviewItem } from "@/lib/art-review-library";
import { reviewItemLimit } from "@/lib/art-review-contract";

export const reviewPrimary = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#534639] px-3 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#403426] disabled:opacity-50";
export const reviewSecondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C2620] hover:bg-[#E8E2D5] disabled:opacity-50";

export function ReviewDialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }} className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? "max-w-4xl" : "max-w-lg"} overflow-y-auto rounded-lg border border-[#A89E90] bg-[#F5F1E8] p-4 text-[#2C2620] backdrop:bg-black/45 sm:p-5`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <button type="button" onClick={onClose} title="关闭" aria-label="关闭" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[#E8E2D5]"><X size={18} aria-hidden="true" /></button>
      </div>
      {children}
    </dialog>
  );
}

function GroupCheck({ name, ids, selected, onToggle }: { name: string; ids: string[]; selected: Set<string>; onToggle: (ids: string[], checked: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const checked = ids.length > 0 && ids.every((id) => selected.has(id));
  const partial = !checked && ids.some((id) => selected.has(id));
  useEffect(() => { if (ref.current) ref.current.indeterminate = partial; }, [partial]);
  return <input type="checkbox" ref={ref} aria-label={name} className="size-5 shrink-0 accent-[#534639]" checked={checked} disabled={!ids.length} onChange={(event) => onToggle(ids, event.target.checked)} />;
}

function RecordChoices({ record, selected, toggle }: {
  record: ReviewItem; selected: Set<string>; toggle: (ids: string[], checked: boolean) => void;
}) {
  const titles = record.photos?.map((photo) => photo.title);
  const cards = (record.photos ?? [record]).map((item, index) => (
    <li key={item.id} className={`relative min-w-0 ${item.images.length ? "" : "col-span-full"}`}>
      <label className="block cursor-pointer overflow-hidden rounded-lg border border-[#C8C2B8] bg-[#FAF7F2] hover:border-[#80684F] has-checked:border-[#534639] has-checked:bg-[#DDD2BF] has-focus-visible:ring-2">
        {!!item.images.length && <span className="relative block aspect-[4/3] bg-[#E4DED2]">
          <Photo source={item.images[0]} alt={item.title} />
        </span>}
        <span className={`flex min-h-11 items-center gap-2 px-2 py-1 text-sm ${item.images.length ? "pr-11" : ""}`}>
          <input type="checkbox" aria-label={item.title} checked={selected.has(item.id)} onChange={(event) => toggle([item.id], event.target.checked)} className="size-5 shrink-0 accent-[#534639]" />
          <span className={item.images.length ? "truncate" : "[overflow-wrap:anywhere]"} title={item.title}>
            {record.photos ? <><span className="text-xs sm:hidden">第{index + 1}张</span><span className="hidden sm:inline">{item.title}</span></> : item.title}
          </span>
        </span>
      </label>
      {!!item.images.length && <PhotoPreview images={record.images} title={item.title} gallery={titles ? { titles, start: index } : undefined} />}
    </li>
  ));
  if (!record.photos) return cards;
  return (
    <li className="col-span-full border-y border-[#C8C2B8] pb-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <GroupCheck name={`整组全选：${record.title}`} ids={record.photos.map((photo) => photo.id)} selected={selected} onToggle={toggle} />
        <span className="shrink-0 font-medium">整组全选</span>
        <span className="min-w-0 flex-1 truncate text-[#5C5448]" title={record.title}>{record.title}</span>
        <span className="shrink-0 text-xs">{record.photos.filter((photo) => selected.has(photo.id)).length} / {record.photos.length} 张</span>
      </label>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{cards}</ul>
    </li>
  );
}

export function ReviewPicker({ collections, previous, loading, onRetry, onSave, onClose }: {
  collections: ReviewCollection[]; previous: string[]; loading: boolean; onRetry: () => void; onSave: (ids: string[]) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState<Set<string>>();
  const selected = draft ?? new Set(previous);
  function toggle(ids: string[], checked: boolean) {
    setDraft((current) => {
      const next = new Set(current ?? previous);
      for (const id of ids) if (checked) next.add(id); else next.delete(id);
      return next;
    });
  }
  return (
    <ReviewDialog title="添加分析对象" onClose={onClose} wide>
      <div className="max-h-[calc(100dvh-14rem)] overflow-y-auto overscroll-contain pr-1">
      {loading ? <p role="status" className="py-5 text-sm text-[#5C5448]">正在读取空间</p> : collections.map((collection) => (
        <section key={collection.name} className="mb-4 border-b border-[#C8C2B8] pb-3">
          <h3 className="mb-2 text-sm font-semibold">{collection.name}</h3>
          {collection.error ? <div className="flex items-center gap-3 text-sm"><p role="alert">读取失败</p><button type="button" onClick={onRetry} className={reviewSecondary}>重试</button></div> : collection.groups.map((group) => {
            const ids = group.items.flatMap((item) => item.photos?.map((photo) => photo.id) ?? [item.id]);
            return (
              <div key={group.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 border-t border-[#DDD3C5] first:border-t-0">
                <div className="flex min-h-11 items-center">
                  <GroupCheck name={`全选空间：${collection.name} / ${group.name}`} ids={ids} selected={selected} onToggle={toggle} />
                </div>
                <details className="min-w-0">
                  <summary className="min-h-11 cursor-pointer py-2.5 text-sm [overflow-wrap:anywhere]">
                    <Folder size={16} aria-hidden="true" className="mx-1 inline-block text-[#6E5945]" /> {group.name} <span className="text-xs text-[#5C5448]">· {ids.length}</span>
                  </summary>
                  {group.items.length ? <ul className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3 lg:grid-cols-4">
                    {group.items.map((record) => <RecordChoices key={record.id} record={record} selected={selected} toggle={toggle} />)}
                  </ul> : <p className="px-2 pb-2 text-sm text-[#5C5448]">空间为空</p>}
                </details>
              </div>
            );
          })}
        </section>
      ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F1E8] pt-2">
        <p role="status" className="text-sm text-[#5C5448]">已选 {selected.size} 项</p>
        <button type="button" onClick={() => onSave([...selected])} disabled={loading || selected.size > reviewItemLimit} className={reviewPrimary}><Check size={16} aria-hidden="true" /> 确认选择</button>
      </div>
      {selected.size > reviewItemLimit && <p role="alert" className="mt-2 text-sm text-[#8B312B]">一轮最多评议 {reviewItemLimit} 项，请减少选择后继续。</p>}
    </ReviewDialog>
  );
}
