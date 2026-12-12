"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowUpRight, ImageOff, Quote } from "lucide-react";
import { chooseDailyArt, getDailyArtDay } from "@/lib/daily-art";
import { dailyArtImageSizes } from "@/lib/daily-art-catalog";
import { readDailyArtPreferences } from "@/lib/daily-art-preferences";

type DailyArt = ReturnType<typeof chooseDailyArt>;

// 仅裁去馆藏扫描的外侧留白，保留原图文件。
const scanCrops: Partial<Record<number, { x: number; y: number; width: number; height: number }>> = {
  282006: { x: 49, y: 30, width: 498, height: 457 },
};

export function DailyArtRecommendation() {
  const [recommendation, setRecommendation] = useState<DailyArt>();
  const [failedImage, setFailedImage] = useState<number>();

  useEffect(() => {
    const controller = new AbortController();
    let preferences: Awaited<ReturnType<typeof readDailyArtPreferences>> | undefined;
    let displayedDay: number | undefined;
    let midnightTimer: number;

    function refresh() {
      const now = new Date();
      const day = getDailyArtDay(now);
      if (day !== displayedDay) {
        displayedDay = day;
        setRecommendation(chooseDailyArt(day, preferences?.texts, preferences?.palettes));
      }
      window.clearTimeout(midnightTimer);
      midnightTimer = window.setTimeout(refresh, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
    }

    const fallbackTimer = window.setTimeout(refresh, 1500);
    void readDailyArtPreferences(controller.signal).then((result) => {
      preferences = result;
    }).catch(() => {}).finally(() => {
      if (controller.signal.aborted) return;
      window.clearTimeout(fallbackTimer);
      displayedDay = undefined;
      refresh();
    });
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(midnightTimer);
    };
  }, []);

  return (
    <section aria-labelledby="daily-art-heading" className="mx-auto max-w-3xl border-y border-[#B8AD9D] pb-4 pt-3 sm:pb-5 sm:pt-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="daily-art-heading" className="text-lg font-semibold text-[#2C2620] sm:text-xl">你可能感兴趣的</h2>
        <span className="text-xs text-[#5C5448] sm:text-sm">每日一作</span>
      </div>
      {recommendation ? (
        <DailyArtFigure recommendation={recommendation} failed={failedImage === recommendation.artwork.id} onError={setFailedImage} />
      ) : (
        <p role="status" className="grid min-h-40 place-items-center text-sm text-[#5C5448]">正在载入作品</p>
      )}
    </section>
  );
}

function DailyArtFigure({ recommendation, failed, onError }: { recommendation: DailyArt; failed: boolean; onError: (id: number) => void }) {
  const { artwork, reason, maxim } = recommendation;
  const [width, height] = dailyArtImageSizes[artwork.id] ?? [600, 450];
  const crop = scanCrops[artwork.id];
  const ratio = crop ? crop.width / crop.height : width / height;

  return (
    <figure className="mx-auto" style={{ width: `min(100%, ${crop?.width ?? width}px, ${ratio * 24}rem, ${ratio * 45}dvh)` }}>
      <div className="rounded-lg border border-[#8B7158] bg-[#E8E2D5] p-1 sm:p-1.5">
        {failed ? (
          <p className="flex min-h-32 items-center justify-center gap-2 p-3 text-sm text-[#5C5448]"><ImageOff size={18} aria-hidden="true" />作品图片暂不可用</p>
        ) : (
          <div className="relative overflow-hidden rounded-sm" style={crop ? { aspectRatio: `${crop.width} / ${crop.height}` } : undefined}>
            <Image
              key={artwork.id}
              src={`/daily-art/${artwork.id}.webp`}
              alt={`《${artwork.title}》`}
              width={width}
              height={height}
              unoptimized
              loading="eager"
              className={crop ? "absolute h-auto max-w-none" : "block h-auto w-full"}
              style={crop ? { width: `${100 * width / crop.width}%`, left: `${-100 * crop.x / crop.width}%`, top: `${-100 * crop.y / crop.height}%` } : undefined}
              onError={() => onError(artwork.id)}
            />
          </div>
        )}
      </div>
      <figcaption className="mt-3 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <div className="min-w-24 flex-1">
            <h3 className="text-base font-semibold text-[#2C2620] sm:text-lg">{artwork.title}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5C5448] sm:text-sm">{artwork.artist} · {artwork.date} · {artwork.medium}</p>
          </div>
          <a href={`https://www.metmuseum.org/art/collection/search/${artwork.id}`} target="_blank" rel="noopener noreferrer" title="在大都会艺术博物馆查看作品" aria-label="在大都会艺术博物馆查看作品" className="grid size-10 shrink-0 place-items-center rounded-md border border-[#A89E90] bg-[#F2EEE4] text-[#4A4238] hover:bg-[#E8E2D5]">
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#5C5448] sm:text-sm">{reason}</p>
        <blockquote className="mt-3 flex items-start gap-2 border-t border-[#C8C2B8] pt-2 text-xs leading-relaxed text-[#5C5448] sm:text-sm">
          <Quote size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="min-w-0">「{maxim}」</span>
        </blockquote>
      </figcaption>
    </figure>
  );
}
