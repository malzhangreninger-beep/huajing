"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Files, FolderPlus, Loader2, Sparkles, Upload, X } from "lucide-react";
import { SpaceDialog, spacePrimaryButton } from "./collection-spaces";
import { maxSpaceNameLength, spaceKey, unfiledSpace, type SpaceLayout } from "@/lib/collection-spaces";
import { classifyFiles, importLimit, prepareFile, type ImportLibrary, type ImportRow } from "@/lib/import-files";
import { formatAttachmentSize, journalImageTypes } from "@/lib/journal-attachments";
import { PhotoPreview } from "./photo-preview";
import { AlbumPicker } from "./album-picker";
import { importLocalJournal } from "@/lib/local-journal";
import { importArtworks } from "@/lib/local-portfolio";

const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C2620] hover:bg-[#E8E2D5] disabled:opacity-50";
const field = "min-h-10 min-w-0 rounded-md border border-[#A89E90] bg-[#FAF7F2] px-2 text-base";
type Props = { library: ImportLibrary; layout: SpaceLayout; requiresCode: boolean; disabled?: boolean; onImported: () => void };

export function BatchImport(props: Props) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <>
    <button type="button" className={secondary} disabled={props.disabled} onClick={() => { setNotice(""); setOpen(true); }}>
      <Files size={17} aria-hidden />批量导入
    </button>
    {open && <ImportDialog {...props} onClose={() => setOpen(false)} onDone={(message) => {
      setOpen(false);
      setNotice(message);
      props.onImported();
    }} />}
    {notice && <p role="status" className="pointer-events-none fixed bottom-[calc(var(--mobile-nav-offset)+1rem)] left-1/2 z-30 w-max max-w-[90vw] -translate-x-1/2 rounded-lg bg-[#37483C] px-4 py-3 text-sm text-white">{notice}</p>}
  </>;
}

function ImportDialog({ library, layout, requiresCode, onClose, onDone }: Omit<Props, "onImported"> & {
  onClose: () => void; onDone: (message: string) => void;
}) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [preview, setPreview] = useState(false);
  const [samples, setSamples] = useState(true);
  const [code, setCode] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [renames, setRenames] = useState<Record<string, string>>({});
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const busy = !!progress || saving;
  const existing = [...layout.spaces, unfiledSpace].map((space) => space.name);
  const pending = extra.filter((name) => !existing.includes(name));
  const displayedName = (name: string) => Object.hasOwn(renames, name) ? renames[name].trim() : name;
  const used = [...new Set(rows.map((row) => displayedName(row.space)))];
  const created = used.filter((name) => !existing.some((item) => spaceKey(item) === spaceKey(name)));
  useEffect(() => () => active.current?.abort(), []);

  async function addFiles(files: File[]) {
    if (active.current || !files.length) return;
    const controller = new AbortController();
    active.current = controller;
    const next = [...rows];
    const skipped: string[] = [];
    setError(""); setIssues([]);
    try {
      for (const [index, file] of files.entries()) {
        if (next.length >= importLimit) {
          skipped.push(`每次最多 ${importLimit} 项，其余 ${files.length - index} 项未添加。`);
          break;
        }
        if (next.some(({ file: f }) => f.name === file.name && f.lastModified === file.lastModified && f.size === file.size)) {
          skipped.push(`${file.name}：重复选择`);
          continue;
        }
        setProgress(`正在读取 ${index + 1} / ${files.length}`);
        try {
          next.push(await prepareFile(file, library.kind, controller.signal));
        } catch (reason) {
          skipped.push(`${file.name}：${reason instanceof Error ? reason.message : "读取失败"}`);
        }
        if (controller.signal.aborted) return;
      }
      setRows(next); setIssues(skipped);
    } finally {
      active.current = null; setProgress("");
    }
  }

  async function classify() {
    if (active.current || !rows.length) return;
    const controller = new AbortController();
    active.current = controller;
    setError(""); setProgress("正在准备分类");
    try {
      const sorted = await classifyFiles(rows, library, layout, samples, code.trim(), controller.signal, setProgress);
      if (controller.signal.aborted) return;
      setRows(sorted); setPreview(true); setExtra([...new Set(sorted.map((row) => row.space))]); setRenames({});
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof TypeError ? "连接失败，请重试或手动分类。" : reason instanceof Error ? reason.message : "分类失败");
    } finally {
      active.current = null; setProgress("");
    }
  }

  async function save() {
    if (busy || !rows.length) return;
    if (used.some((name) => !spaceKey(name))) { setError("请补全新空间名称。"); return; }
    setSaving(true); setError("");
    try {
      const records = rows.map((row) => ({ ...row, space: displayedName(row.space) }));
      if (library.kind === "作品") await importArtworks(records);
      else await importLocalJournal(records);
    } catch {
      setSaving(false); setError("本批未保存，请检查浏览器可用空间，或减少文件后重试。");
      return;
    }
    onDone(`已导入 ${rows.length} 项 · 归入 ${new Set(used.map(spaceKey)).size} 个空间`);
  }

  return (
    <SpaceDialog title={preview ? "确认归类" : `批量导入${library.kind}`} busy={busy} onClose={onClose} wide>
      <div className="space-y-3">
        {!preview && <>
          <input ref={input} type="file" multiple hidden aria-label="导入文件" onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void addFiles(files);
          }} />
          <div onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); if (!busy) void addFiles(Array.from(event.dataTransfer.files)); }}
            className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#998875] bg-[#EBE5D8] p-2">
            <div className="flex flex-wrap justify-center gap-2">
              <AlbumPicker disabled={busy} onSelect={addFiles} />
              <button type="button" disabled={busy} onClick={() => input.current?.click()} className={secondary}>
                <Upload size={17} aria-hidden />选择文件
              </button>
            </div>
            <span className="text-xs text-[#5C5448]">每批最多 {importLimit} 项 · 单项不超过 {library.kind === "作品" ? 20 : 6} MB</span>
          </div>
        </>}
        {issues.length > 0 && <div role="alert" className="max-h-20 overflow-auto text-sm text-[#8B312B] [overflow-wrap:anywhere]">
          未添加：{issues.join("；")}
        </div>}
        {rows.length > 0 && <>
          <p className="text-sm font-medium">{rows.length} 项{preview && ` · 新建 ${new Set(created.map(spaceKey)).size} 个空间`}</p>
          <ul className="max-h-[40dvh] divide-y divide-[#D6CDBE] overflow-y-auto border-y border-[#C8C2B8]">
            {rows.map(({ file, text, preview: image, space }, index) => (
              <li key={`${file.name}-${file.size}-${file.lastModified}`} className={`grid grid-cols-[auto_minmax(0,1fr)_36px] items-center gap-2 py-2 ${preview ? "sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,35%)_36px]" : ""}`}>
                {image ? <div className="h-20 w-24 sm:h-24 sm:w-32">
                  <PhotoPreview images={[journalImageTypes.includes(file.type) ? file : image]} cover={image} title={file.name} thumbnail />
                </div> : <FileText size={24} className="mx-2 text-[#6E5945]" />}
                <div className="min-w-0">
                  <p className="truncate text-sm" title={file.name}>{file.name}</p>
                  <p className="text-xs text-[#5C5448]">{formatAttachmentSize(file.size)}{!image && !text ? " · 仅按文件名和类型" : ""}</p>
                </div>
                {preview && <select aria-label={`${file.name} 的空间`} value={space} disabled={busy}
                  className={`${field} col-span-3 row-start-2 w-full sm:col-span-1 sm:col-start-3 sm:row-start-1`}
                  onChange={(event) => setRows(rows.map((item, i) => i === index ? { ...item, space: event.target.value } : item))}>
                  {[...pending, ...existing].map((name) => <option key={name} value={name}>{pending.includes(name) ? "新建 · " : ""}{displayedName(name) || name}</option>)}
                </select>}
                <button type="button" title="移除" aria-label={`移除 ${file.name}`} className={`col-start-3 row-start-1 grid size-9 place-items-center rounded-md hover:bg-[#E8E2D5] ${preview ? "sm:col-start-4" : ""}`}
                  disabled={busy} onClick={() => { setRows(rows.filter((_, i) => i !== index)); if (rows.length === 1) setPreview(false); }}>
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {preview ? <>
            {pending.length > 0 && <div className="max-h-36 space-y-2 overflow-y-auto">
              {pending.filter((name) => rows.some((item) => item.space === name)).map((name) => <label key={name} className="flex items-center gap-2 text-sm">
                新空间名
                <input className={`${field} flex-1`} aria-label={`新空间名：${name}`} disabled={busy} maxLength={maxSpaceNameLength}
                  value={Object.hasOwn(renames, name) ? renames[name] : name} onChange={(event) => setRenames({ ...renames, [name]: event.target.value })} />
              </label>)}
            </div>}
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              const name = newName.trim();
              if (!spaceKey(name) || busy) return;
              const match = [...existing, ...pending].find((item) => spaceKey(displayedName(item)) === spaceKey(name));
              const key = match ?? crypto.randomUUID();
              if (!match) {
                setExtra([...extra, key]);
                setRenames({ ...renames, [key]: name });
              }
              setRows(rows.map((row) => row.space === unfiledSpace.name ? { ...row, space: key } : row));
              setNewName("");
            }}>
              <input aria-label="另建空间名称" placeholder="另建空间" maxLength={maxSpaceNameLength} value={newName} disabled={busy}
                onChange={(event) => setNewName(event.target.value)} className={`${field} flex-1`} />
              <button type="submit" className={secondary} disabled={busy || !newName.trim()}><FolderPlus size={17} />添加空间</button>
            </form>
          </> : <>
            {layout.spaces.length > 0 && <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={samples} disabled={busy} onChange={(event) => setSamples(event.target.checked)} className="size-4 accent-[#6E5945]" />
              参考已有空间的文字和缩略图样本
            </label>}
            <p className="text-xs leading-relaxed text-[#5C5448]">AI 分类会向 DeepSeek 发送空间名、文件名、类型、图片缩略图、PDF 首页和可读文字节选{samples && layout.spaces.length ? "，以及已有空间样本" : ""}。原件仅在本机保存。</p>
            {requiresCode && <input type="password" placeholder="评议访问码" aria-label="评议访问码" autoComplete="off" disabled={busy} className={`${field} w-full`} value={code} onChange={(event) => setCode(event.target.value)} />}
          </>}
        </>}
        {error && <p role="alert" className="text-sm text-[#8B312B]">{error}</p>}
        {(busy || rows.length > 0) && <div className="flex flex-wrap items-center justify-end gap-2">
          {busy ? <>
            <p role="status" className="mr-auto flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />{progress || "正在保存"}</p>
            {!saving && <button type="button" className={secondary} onClick={() => active.current?.abort()}>停止</button>}
          </> : preview ? <>
            <button type="button" className={secondary} onClick={() => { setPreview(false); setError(""); }}>返回</button>
            <button type="button" className={spacePrimaryButton} onClick={() => void save()}>确认导入 {rows.length} 项</button>
          </> : <>
            <button type="button" className={secondary} onClick={() => { setPreview(true); setError(""); }}>手动分类</button>
            <button type="button" className={spacePrimaryButton} disabled={requiresCode && !code.trim()} onClick={() => void classify()}><Sparkles size={16} />AI 自动分类</button>
          </>}
        </div>}
      </div>
    </SpaceDialog>
  );
}
