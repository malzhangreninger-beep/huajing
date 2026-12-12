"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText, FolderInput, FolderPlus, ImagePlus, Images, Pencil, Plus, Trash2, X } from "lucide-react";
import { BatchImport } from "@/components/batch-import";
import { AlbumPicker } from "@/components/album-picker";
import { PhotoPreview } from "@/components/photo-preview";
import { importLimit } from "@/lib/import-files";
import { SpaceActionDialog, spacePrimaryButton, SpacesList } from "@/components/collection-spaces";
import { ImageTextRecognition } from "@/components/image-text-recognition";
import { applySpaceAction, spaceHref, unfiledSpace, type SpaceAction, type SpaceLayout } from "@/lib/collection-spaces";
import {
  artworkImageTypes,
  changePortfolioSpaces,
  deleteArtwork,
  getArtworkTitle,
  listArtworks,
  listPortfolioSpaces,
  maxArtworkImageBytes,
  maxArtworkNotesLength,
  maxArtworkTitleLength,
  saveArtworks,
  type Artwork,
} from "@/lib/local-portfolio";

const primaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#6E5945] px-3 py-2 text-sm font-semibold text-white hover:bg-[#554434] disabled:opacity-50 sm:px-4";
const secondaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C2620] hover:bg-[#E8E2D5] disabled:opacity-50";
const iconButton = "inline-grid size-11 shrink-0 place-items-center rounded-lg text-[#5C5448] hover:bg-[#E8E2D5] hover:text-[#2C2620]";
const fieldClass = "w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-base text-[#2C2620]";

function ArtworkImage({ image, alt, downloadName }: { image: Blob; alt: string; downloadName?: string }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(image);
    if (imageRef.current) imageRef.current.src = url;
    if (downloadRef.current) downloadRef.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [image, downloadName]);

  return (
    <>
      {artworkImageTypes.includes(image.type) ? <div className={downloadName ? "flex justify-center bg-[#E7E2D8]" : "aspect-[4/3] overflow-hidden bg-[#E7E2D8]"}>
        {/* 浏览器中的原图直接通过对象 URL 显示，不经过服务器。 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imageRef} alt={alt} loading={downloadName ? "eager" : "lazy"} className={downloadName ? "max-h-[58dvh] max-w-full object-contain" : "h-full w-full object-contain"} />
      </div> : <div className="grid aspect-[4/3] place-content-center justify-items-center gap-3 bg-[#E7E2D8] p-4 text-[#5C5448]">
        <FileText size={42} aria-hidden />
        <span className="text-sm [overflow-wrap:anywhere]">{downloadName || (image instanceof File ? image.name : alt)}</span>
      </div>}
      {downloadName && (
        <a ref={downloadRef} download={downloadName} className={`${secondaryButton} mt-4 w-fit`}>
          <Download size={17} aria-hidden="true" /> {artworkImageTypes.includes(image.type) ? "下载原图" : "下载原文件"}
        </a>
      )}
    </>
  );
}

function PortfolioDialog({ children, title, onClose, busy = false }: { children: ReactNode; title: string; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="portfolio-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg border border-[#A89E90] bg-[#F5F1E8] p-4 text-[#2C2620] backdrop:bg-black/40 sm:p-6"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <h2 id="portfolio-dialog-title" className="min-w-0 self-center text-xl font-semibold [overflow-wrap:anywhere]">{title}</h2>
        <button type="button" title="关闭" aria-label="关闭" disabled={busy} onClick={onClose} className={iconButton}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function ArtworkForm({ previous, spaceId, onSave, onClose }: { previous?: Artwork; spaceId: string; onSave: (artworks: Artwork[]) => void; onClose: () => void }) {
  const [title, setTitle] = useState(previous?.title ?? "");
  const [notes, setNotes] = useState(previous?.notes ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const file = files[0];
  const image = file ?? previous?.image;

  async function selectImages(selected: File[]) {
    setChecking(true);
    setError("");
    const next = previous ? [] : [...files];
    const issues: string[] = [];
    for (const candidate of selected) {
      if (next.length >= importLimit) {
        issues.push(`一次最多添加 ${importLimit} 张，后续照片未添加。`);
        break;
      }
      if (!artworkImageTypes.includes(candidate.type) || !candidate.size || candidate.size > maxArtworkImageBytes) {
        issues.push(`${candidate.name}：格式不支持、为空或超过 20 MB。`);
        continue;
      }
      if (next.some((item) => item.name === candidate.name && item.size === candidate.size && item.lastModified === candidate.lastModified)) {
        issues.push(`${candidate.name}：重复选择。`);
        continue;
      }
      const url = URL.createObjectURL(candidate);
      try {
        const preview = new window.Image();
        preview.src = url;
        await preview.decode();
        next.push(candidate);
      } catch {
        issues.push(`${candidate.name}：无法读取图片。`);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (next.length) setFiles(next);
    setError(issues.join(" "));
    setChecking(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || saving || !image) return;
    setSaving(true);
    setError("");
    try {
      const fields = files.length > 1
        ? files.map((item) => ({ image: item, imageName: item.name, notes, title: title.trim() || item.name.replace(/\.[^.]+$/, "").slice(0, maxArtworkTitleLength) }))
        : [{ title, notes, image, imageName: file?.name ?? previous?.imageName ?? "" }];
      onSave(await saveArtworks(fields, previous, spaceId));
    } catch {
      setError("未能保存作品，请检查当前浏览器的存储空间后重试。");
      setSaving(false);
    }
  }

  return (
    <PortfolioDialog title={previous ? "编辑作品" : "添加作品"} onClose={onClose} busy={checking || saving}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{files.length > 1 ? `已选 ${files.length} 张 · 分别保存` : "作品图片"}</span>
            <AlbumPicker inputLabel="作品图片" multiple={!previous} disabled={checking || saving}
              label={previous ? "更换图片" : files.length ? "继续添加" : "从相册多选"} onSelect={selectImages} />
          </div>
          {files.length > 1 ? <ul className="grid max-h-[40dvh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {files.map((item) => <li key={`${item.name}-${item.size}-${item.lastModified}`} className="min-w-0">
              <div className="aspect-[4/3]"><PhotoPreview images={[item]} title={item.name} thumbnail /></div>
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-sm">{item.name}</span>
                <button type="button" className={iconButton} disabled={checking || saving} aria-label={`移除 ${item.name}`} title="移除"
                  onClick={() => setFiles(files.filter((other) => other !== item))}><X size={16} /></button>
              </div>
            </li>)}
          </ul> : image && <ArtworkImage image={image} alt="待保存的作品预览" />}
          {!previous && files.length === 1 && <button type="button" className={secondaryButton} disabled={checking || saving} onClick={() => setFiles([])}>
            <X size={16} />移除图片
          </button>}
          <p className="text-xs text-[#5C5448] [overflow-wrap:anywhere]">
            {checking ? "正在读取图片…" : files.length > 1 ? "单张不超过 20 MB" : file?.name ?? previous?.imageName ?? "JPG、PNG、WebP、GIF、AVIF、BMP · 单张不超过 20 MB"}
          </p>
        </div>
        <label className="block space-y-2 text-sm font-medium">
          <span>{files.length > 1 ? "统一名称（选填，默认使用文件名）" : "作品名称（选填）"}</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={maxArtworkTitleLength} disabled={saving} className={`${fieldClass} min-h-11`} />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          <span>{files.length > 1 ? "统一创作说明（选填）" : "创作说明（选填）"}</span>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={maxArtworkNotesLength} disabled={saving} className={`${fieldClass} resize-y`} />
        </label>
        {files.length <= 1 && <ImageTextRecognition
          disabled={checking || saving}
          sourceImage={image && artworkImageTypes.includes(image.type) ? image : undefined}
          insertLabel="插入创作说明"
          insertError={`插入后创作说明会超过 ${maxArtworkNotesLength} 字，请先精简识别结果。`}
          onInsert={(text) => {
            const next = notes.trim() ? `${notes.trimEnd()}\n\n${text}` : text;
            if (next.length > maxArtworkNotesLength) return false;
            setNotes(next);
            return true;
          }}
        />}
        {error && <p role="alert" className="text-sm text-[#8B312B]">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-[#C8C2B8] pt-4">
          <button type="button" onClick={onClose} disabled={checking || saving} className={secondaryButton}>取消</button>
          <button type="submit" disabled={!image || checking || saving} className={primaryButton}>
            {saving ? "正在保存" : files.length > 1 ? `保存 ${files.length} 件作品` : "保存作品"}
          </button>
        </div>
      </form>
    </PortfolioDialog>
  );
}

type PortfolioView = { kind: "edit"; artwork?: Artwork } | { kind: "preview" | "delete"; artwork: Artwork };

export function PortfolioContent({ spaceId, requiresCode }: { spaceId?: string; requiresCode: boolean }) {
  const router = useRouter();
  const [collection, setCollection] = useState<{ artworks: Artwork[]; layout: SpaceLayout }>();
  const [spaceAction, setSpaceAction] = useState<SpaceAction>();
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [view, setView] = useState<PortfolioView>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([listArtworks(), listPortfolioSpaces()]).then(
      ([artworks, layout]) => { if (active) setCollection({ artworks, layout }); },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const close = () => setView(undefined);

  function acceptSaved(artworks: Artwork[]) {
    setCollection((current) => {
      if (!current) return current;
      const first = artworks[0];
      if (current.artworks.some((item) => item.id === first.id)) {
        return { ...current, artworks: current.artworks.map((item) => item.id === first.id ? first : item) };
      }
      const assignments = { ...current.layout.assignments };
      if (spaceId && spaceId !== unfiledSpace.id) {
        for (const artwork of artworks) assignments[artwork.id] = spaceId;
      }
      return { artworks: [...artworks, ...current.artworks], layout: { ...current.layout, assignments } };
    });
    close();
  }

  async function remove(artwork: Artwork) {
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteArtwork(artwork.id);
      setCollection((current) => current && { ...current, artworks: current.artworks.filter((item) => item.id !== artwork.id) });
      close();
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  async function saveSpaceAction(value: string) {
    if (!spaceAction) return;
    const action = spaceAction;
    const id = action.kind === "create" ? crypto.randomUUID() : "";
    await changePortfolioSpaces((layout) => applySpaceAction(layout, action, value, id));
    const layout = await listPortfolioSpaces();
    setCollection((current) => current && { ...current, layout });
    setSpaceAction(undefined);
    if (id) router.push(spaceHref("/portfolio", id));
  }

  const selectedSpace = spaceId === unfiledSpace.id ? unfiledSpace : collection?.layout.spaces.find((space) => space.id === spaceId);
  const counts = new Map<string, number>();
  const visibleArtworks = collection?.artworks.filter((artwork) => {
    const target = collection.layout.assignments[artwork.id] ?? unfiledSpace.id;
    counts.set(target, (counts.get(target) ?? 0) + 1);
    return target === spaceId;
  }) ?? [];

  return (
    <>
      <header className="workspace-header sticky top-0 z-20 border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            {spaceId ? (
              <Link href="/portfolio" title="返回空间列表" aria-label="返回空间列表" className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#A89E90] text-[#5C5448] hover:bg-[#E8E2D5]">
                <ArrowLeft size={18} aria-hidden="true" />
              </Link>
            ) : (
              <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#A89E90] bg-[#EBE5D8] text-[#6E5945]">
                <Images size={20} aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-[#2C2620] [overflow-wrap:anywhere] sm:text-xl">{selectedSpace?.name ?? "我的作品"}</h1>
              <p className="text-xs text-[#5C5448] sm:text-sm">{spaceId ? "我的作品" : "仅保存在当前浏览器"}</p>
            </div>
          </div>
          {!spaceId ? (
            <div className="flex flex-wrap items-center gap-2">
              {collection && !loadError && <BatchImport library={{ kind: "作品", items: collection.artworks }} layout={collection.layout} requiresCode={requiresCode} onImported={() => setLoadAttempt((count) => count + 1)} />}
              <button type="button" disabled={!collection || loadError} onClick={() => setSpaceAction({ kind: "create" })} className={spacePrimaryButton}>
                <FolderPlus size={17} aria-hidden="true" /> 新建空间
              </button>
            </div>
          ) : collection && selectedSpace && (
            <button type="button" onClick={() => setView({ kind: "edit" })} className={spacePrimaryButton}>
              <Plus size={17} aria-hidden="true" /> 添加作品
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8 sm:py-8">
        {loadError ? (
          <div className="flex flex-wrap items-center gap-3 text-sm text-[#5C5448]">
            <p role="alert">无法读取作品。</p>
            <button type="button" onClick={() => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1); }} className={secondaryButton}>重试</button>
          </div>
        ) : !collection ? (
          <p role="status" className="text-sm text-[#5C5448]">正在读取作品</p>
        ) : !spaceId ? (
          <SpacesList basePath="/portfolio" kind="作品" spaces={collection.layout.spaces} counts={counts} onRename={(space) => setSpaceAction({ kind: "rename", space })} onRemove={(space) => setSpaceAction({ kind: "remove", space })} />
        ) : !selectedSpace ? (
          <p className="py-12 text-center text-sm text-[#5C5448]">这个空间不存在或已被删除。</p>
        ) : visibleArtworks.length === 0 ? (
          <div className="grid justify-items-center gap-3 border-y border-[#C8C2B8] py-12 text-center text-[#5C5448]">
            <ImagePlus size={28} aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#2C2620]">还没有作品</h2>
          </div>
        ) : (
          <ul aria-label="作品列表" className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 xl:grid-cols-3">
            {visibleArtworks.map((artwork) => {
              const title = getArtworkTitle(artwork);
              return (
                <li key={artwork.id} className="canvas-card min-w-0 overflow-hidden rounded-lg">
                  <button type="button" onClick={() => setView({ kind: "preview", artwork })} aria-label={`查看作品：${title}`} className="block w-full focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[#6E5945]">
                    <ArtworkImage image={artwork.image} alt={title} />
                  </button>
                  <div className="p-3">
                    <div className="flex flex-wrap items-start justify-end gap-1">
                      <h2 className="min-w-20 flex-1 self-center text-base font-semibold text-[#2C2620] [overflow-wrap:anywhere]">{title}</h2>
                      {collection.layout.spaces.length > 0 && (
                        <button type="button" onClick={() => setSpaceAction({ kind: "move", entryId: artwork.id, from: selectedSpace.id })} title="移动作品" aria-label={`移动作品：${title}`} className={iconButton}>
                          <FolderInput size={17} aria-hidden="true" />
                        </button>
                      )}
                      <button type="button" onClick={() => setView({ kind: "edit", artwork })} title="编辑作品" aria-label={`编辑作品：${title}`} className={iconButton}>
                        <Pencil size={17} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => { setDeleteError(false); setView({ kind: "delete", artwork }); }} title="删除作品" aria-label={`删除作品：${title}`} className={iconButton}>
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </div>
                    {artwork.notes && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-[#5C5448] [overflow-wrap:anywhere]">{artwork.notes}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {spaceAction && collection && <SpaceActionDialog kind="作品" action={spaceAction} spaces={collection.layout.spaces} onSave={saveSpaceAction} onClose={() => setSpaceAction(undefined)} />}
      {view?.kind === "edit" && selectedSpace && <ArtworkForm previous={view.artwork} spaceId={selectedSpace.id} onSave={acceptSaved} onClose={close} />}
      {view?.kind === "preview" && (
        <PortfolioDialog title={getArtworkTitle(view.artwork)} onClose={close}>
          <ArtworkImage image={view.artwork.image} alt={getArtworkTitle(view.artwork)} downloadName={view.artwork.imageName} />
          {view.artwork.notes && <p className="mt-4 whitespace-pre-wrap text-sm text-[#4A4238] [overflow-wrap:anywhere]">{view.artwork.notes}</p>}
        </PortfolioDialog>
      )}
      {view?.kind === "delete" && (
        <PortfolioDialog title="删除作品？" onClose={close} busy={deleting}>
          <p className="text-sm text-[#5C5448] [overflow-wrap:anywhere]">「{getArtworkTitle(view.artwork)}」将从当前浏览器移除，且无法恢复。</p>
          {deleteError && <p role="alert" className="mt-2 text-sm text-[#8B312B]">未能删除作品，请重试。</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={close} disabled={deleting} className={secondaryButton}>取消</button>
            <button type="button" onClick={() => void remove(view.artwork)} disabled={deleting} className="min-h-11 rounded-lg bg-[#8B312B] px-4 text-sm font-semibold text-white disabled:opacity-50">
              {deleting ? "正在删除" : "确认删除"}
            </button>
          </div>
        </PortfolioDialog>
      )}
    </>
  );
}
