"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ScanText } from "lucide-react";

const screenshotTypes = ["image/png", "image/jpeg", "image/webp", "image/bmp", "image/gif", "image/avif"];
const maxScreenshotBytes = 20 * 1024 * 1024;

async function getRecognitionImage(file: Blob): Promise<Blob> {
  if (file.type !== "image/avif" && file.type !== "image/webp") return file;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法读取图片像素");
    context.drawImage(bitmap, 0, 0);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((image) => image ? resolve(image) : reject(new Error("无法转换图片格式")), "image/png");
    });
  } finally {
    bitmap.close();
  }
}

export function ImageTextRecognition({
  disabled,
  onInsert,
  insertLabel,
  insertError,
  sourceImage,
}: {
  disabled: boolean;
  onInsert: (text: string) => boolean;
  insertLabel: string;
  insertError: string;
  sourceImage?: Blob;
}) {
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }, []);

  async function recognize(file: Blob) {
    if (active.current) return;
    setError("");
    if (!screenshotTypes.includes(file.type) || !file.size || file.size > maxScreenshotBytes) {
      setError("请选择 20 MB 以内的 PNG、JPEG、WebP、BMP、GIF 或 AVIF 图片。");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setProgress(0);
    setText("");
    setConfidence(null);
    let worker: import("tesseract.js").Worker | undefined;
    const stopWorker = () => {
      const current = worker;
      worker = undefined;
      void current?.terminate().catch(() => {});
    };
    const timer = setTimeout(() => controller.abort(), 90_000);

    try {
      const failed = new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () => reject(new Error("图片识别已中止")), { once: true });
      });
      const result = await Promise.race([
        (async () => {
          const image = await getRecognitionImage(file);
          const { createWorker, OEM, PSM } = await import("tesseract.js");
          signal.throwIfAborted();
          worker = await createWorker(["eng", "chi_sim"], OEM.LSTM_ONLY, {
            workerPath: "/ocr/worker.min.js",
            corePath: "/ocr/tesseract-core-lstm.wasm.js",
            langPath: "/ocr",
            workerBlobURL: false,
            errorHandler: (error: unknown) => console.error("图片识别引擎异常:", error),
            logger: ({ status, progress: amount }) => {
              if (!signal.aborted && status === "recognizing text") {
                setProgress(Math.max(1, Math.round(amount * 100)));
              }
            },
          });
          if (signal.aborted) stopWorker();
          signal.throwIfAborted();
          if (!worker) throw new Error("图片识别引擎未就绪");
          await worker.setParameters({
            tessedit_pageseg_mode: PSM.AUTO,
            preserve_interword_spaces: "1",
          });
          return worker.recognize(image);
        })(),
        failed,
      ]);
      const recognizedText = result.data.text.trim();
      if (!recognizedText) {
        setError("没识别到文字，请试试更清晰的图片。");
        return;
      }
      setText(recognizedText);
      setConfidence(Math.round(result.data.confidence));
    } catch {
      if (active.current === controller) {
        setError(signal.aborted ? "图片识别超时，请重试。" : "图片识别失败，请换一张图片重试。");
      }
    } finally {
      clearTimeout(timer);
      stopWorker();
      if (active.current === controller) {
        active.current = null;
        setProgress(null);
      }
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept={screenshotTypes.join(",")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void recognize(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={disabled || progress !== null}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#A89E90] px-3 text-sm font-medium text-[#4A4238] hover:bg-[#F2EEE4] disabled:opacity-50"
        >
          <ScanText size={16} aria-hidden="true" />
          识别截图
        </button>
        {sourceImage && (
          <button
            type="button"
            onClick={() => void recognize(sourceImage)}
            disabled={disabled || progress !== null}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#A89E90] px-3 text-sm font-medium text-[#4A4238] hover:bg-[#F2EEE4] disabled:opacity-50"
          >
            <ScanText size={16} aria-hidden="true" />
            识别作品图片
          </button>
        )}
      </div>
      {progress !== null && (
        <p role="status" className="flex items-center gap-2 text-sm text-[#5C5448]">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          {progress === 0 ? "正在加载识别模型" : `正在识别 ${progress}%`}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-[#8B312B]">{error}</p>}
      {confidence !== null && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-[#4A4238]">
            识别结果 · 置信度 {confidence}%
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              disabled={disabled}
              className="mt-2 block w-full rounded-md border border-[#A89E90] bg-[#FAF7F2] p-3 text-base text-[#2C2620]"
            />
          </label>
          <button
            type="button"
            disabled={disabled || !text.trim()}
            onClick={() => {
              if (onInsert(text.trim())) {
                setText("");
                setConfidence(null);
                setError("");
              } else {
                setError(insertError);
              }
            }}
            className="min-h-11 rounded-md bg-[#E8E2D5] px-3 text-sm font-medium text-[#2C2620] hover:bg-[#E0DCD4] disabled:opacity-50"
          >
            {insertLabel}
          </button>
        </div>
      )}
    </div>
  );
}
