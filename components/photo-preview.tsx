"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Loader2, X, ZoomIn } from "lucide-react";
import type { ReviewItem } from "@/lib/art-review-library";

type Source = string | File | ReviewItem["images"][number];

export function Photo({ source, alt }: { source: Source; alt: string }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (typeof source === "string") return;
    const input = source;
    const controller = new AbortController();
    const { signal } = controller;
    let objectUrl: string | undefined;
    async function load() {
      try {
        const blob = typeof input === "function" ? await input(signal) : input;
        if (signal.aborted) return;
        if (!blob?.size) throw new Error("图片不可用");
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    // 不读取折叠空间和屏幕外的原图，避免一次加载整个素材库。
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void load();
    });
    observer.observe(frame.current!);
    return () => {
      observer.disconnect();
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  const src = typeof source === "string" ? source : url;
  return <span ref={frame} className="grid size-full min-h-0 min-w-0 place-items-center overflow-hidden">
    {failed ? <ImageOff aria-label="图片无法显示" size={20} /> : src ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} className="size-full min-h-0 min-w-0 object-contain" onError={() => setFailed(true)} />
    ) : <Loader2 aria-label="正在读取图片" className="animate-spin" size={18} />}
  </span>;
}

const icon = "grid size-11 shrink-0 place-items-center rounded-lg text-[#3F352A] hover:bg-[#E8E2D5]";

export function PhotoPreview({ images, title, thumbnail = false, cover, gallery }: {
  images: Source[]; title: string; thumbnail?: boolean; cover?: string;
  gallery?: { titles: string[]; start: number };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number>();
  const move = (step: number) => setIndex((current) => ((current ?? 0) + step + images.length) % images.length);
  if (!images.length) return null;
  return <>
    <button type="button" title="查看大图" aria-label={`查看大图：${title}`} onClick={() => {
      setIndex(gallery?.start ?? 0);
      dialog.current?.showModal();
    }} className={thumbnail
      ? "relative block size-full overflow-hidden rounded-md bg-[#E4DED2] hover:ring-2 hover:ring-[#80684F]"
      : "absolute bottom-0.5 right-0.5 grid size-10 place-items-center rounded-md text-[#42372D] hover:bg-[#E8E2D5]"}>
      {thumbnail ? <Photo source={cover ?? images[0]} alt={title} /> : <ZoomIn size={18} aria-hidden />}
      {thumbnail && images.length > 1 && <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 text-xs text-white">{images.length}</span>}
    </button>
    <dialog ref={dialog} aria-label={`图片预览：${title}`} onCancel={(event) => event.stopPropagation()}
      onClose={(event) => { event.stopPropagation(); setIndex(undefined); }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-5xl rounded-lg bg-[#F5F1E8] p-2 text-[#2C2620] backdrop:bg-black/70">
      {index !== undefined && <>
        <div className="flex items-center justify-between gap-2 pl-2">
          <p className="min-w-0 truncate text-base" title={gallery?.titles[index] ?? title}>{gallery?.titles[index] ?? title}</p>
          <button type="button" className={icon} title="关闭预览" aria-label="关闭预览" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        <div className="h-[min(75dvh,calc(100dvh-10rem))] bg-[#E4DED2]">
          <Photo key={index} source={images[index]} alt={gallery?.titles[index] ?? `${title} · 第 ${index + 1} 张`} />
        </div>
        {images.length > 1 && <div className="flex items-center justify-center gap-4 text-sm">
          <button type="button" className={icon} title="上一张" aria-label="上一张" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <span aria-live="polite">{index + 1} / {images.length}</span>
          <button type="button" className={icon} title="下一张" aria-label="下一张" onClick={() => move(1)}><ChevronRight size={20} /></button>
        </div>}
      </>}
    </dialog>
  </>;
}
