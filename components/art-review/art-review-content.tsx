"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FolderOpen, Loader2, MessagesSquare, Plus, Send, Square, X } from "lucide-react";
import Markdown from "react-markdown";
import { prepareMaterials, readReviewLibrary, type ReviewCollection } from "@/lib/art-review-library";
import { reviewSelection, reviewStarters } from "@/lib/art-review-context";
import { reviewHistoryLimit, reviewItemLimit, reviewMessageSchema, reviewQuestionLimit, type ReviewMessage, type ReviewRequest } from "@/lib/art-review-contract";
import { ReviewDialog, ReviewPicker, reviewPrimary, reviewSecondary } from "./review-dialog";
import { PhotoPreview } from "@/components/photo-preview";

const storageKey = "huajing-art-review-v1";
type Turn = ReviewMessage & { scope?: string };

function restore(): { turns: Turn[]; ids: string[] } {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!data) return { turns: [], ids: [] };
    const ids = Array.isArray(data.ids) ? data.ids.filter((id: unknown): id is string => typeof id === "string").slice(0, reviewItemLimit) : [];
    const turns = Array.isArray(data.turns) ? data.turns.slice(-60).flatMap((turn: unknown) => {
      const parsed = reviewMessageSchema.safeParse(turn);
      if (!parsed.success) return [];
      const scope = (turn as { scope?: unknown }).scope;
      return [{ ...parsed.data, ...(typeof scope === "string" && { scope: scope.slice(0, 2400) }) }];
    }) : [];
    return { turns, ids };
  } catch { return { turns: [], ids: [] }; }
}

async function askReview(input: ReviewRequest, code: string, signal: AbortSignal) {
  const response = await fetch("/api/art-review", {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", ...(code && { "X-Art-Review-Code": code }) },
    body: JSON.stringify(input),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.reply !== "string") throw new Error(body?.error ?? "评议请求未完成，请重试。");
  return body.reply as string;
}

export function ArtReviewContent({ requiresCode }: { requiresCode: boolean }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [collections, setCollections] = useState<ReviewCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [question, setQuestion] = useState("");
  const [code, setCode] = useState("");
  const [dialog, setDialog] = useState<"picker" | "send" | "reset">();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [pendingTurn, setPendingTurn] = useState<Turn>();
  const active = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = restore();
      setTurns(saved.turns); setIds(saved.ids); setRestored(true);
    }, 0);
    return () => { window.clearTimeout(timer); active.current?.abort(); };
  }, []);

  useEffect(() => {
    let alive = true;
    void readReviewLibrary().then((result) => { if (alive) setCollections(result); })
      .catch(() => { if (alive) setCollections([{ name: "作品与素材", groups: [], error: true }]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [loadAttempt]);

  useEffect(() => {
    if (turns.length || pendingTurn) end.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, pendingTurn]);

  function persist(nextTurns: Turn[], nextIds: string[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ turns: nextTurns.slice(-60), ids: nextIds }));
      setStorageWarning(false);
    } catch { setStorageWarning(true); }
  }

  function changeSelection(next: string[]) {
    setIds(next); persist(turns, next);
  }

  const records = collections.flatMap((collection) => collection.groups.flatMap((group) => group.items));
  const allItems = new Map(records.flatMap((item) => [item, ...item.photos ?? []]).map((item) => [item.id, item]));
  const selected = ids.flatMap((id) => { const item = allItems.get(id); return item ? [item] : []; });
  const missing = ids.length - selected.length;
  const plannedImages = selected.reduce((count, item) => count + item.images.length, 0);
  const starters = reviewStarters(selected);
  const busy = progress !== "";
  const close = () => setDialog(undefined);

  async function send() {
    const text = question.trim();
    if (!text || active.current || loading || !restored || (requiresCode && !code.trim())) return;
    close(); setError("");
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPendingTurn({ role: "user", text });
    setProgress("正在准备本轮资料");
    try {
      const batches = await prepareMaterials(selected, signal);
      const items = batches.flat();
      const images = items.reduce((count, item) => count + item.images.length, 0);
      const skipped = items.reduce((count, item) => count + item.unavailable, 0);
      const scope = `${reviewSelection(items).summary || "未选资料"} · ${images} 张图片${skipped ? ` · ${skipped} 个文件未发送` : ""}${missing ? ` · ${missing} 项已不可用` : ""}${batches.length > 1 ? ` · ${batches.length} 批` : ""}`;
      setPendingTurn({ role: "user", text, scope });
      const history = turns.slice(-reviewHistoryLimit).map(({ role, text, scope }) => ({ role, text: scope && role === "user" ? `${text}\n[当时资料：${scope}]` : text }));
      let reply: string;
      if (batches.length <= 1) {
        setProgress("正在评议");
        reply = await askReview({ mode: "chat", question: text, history, materials: batches[0] ?? [] }, code, signal);
      } else {
        const notes: string[] = [];
        for (const [index, materials] of batches.entries()) {
          setProgress(`正在评议第 ${index + 1} / ${batches.length} 批`);
          notes.push(await askReview({ mode: "batch", question: text, history, materials }, code, signal));
        }
        setProgress("正在汇总评议");
        const sources = items.map(({ label, source, space, text, unavailable }) => ({ label, source, space, text, unavailable }));
        reply = await askReview({ mode: "synthesis", question: text, history, sources, notes, scope }, code, signal);
      }
      const next: Turn[] = [...turns, { role: "user", text, scope }, { role: "assistant", text: reply }].slice(-60) as Turn[];
      setTurns(next); persist(next, ids); setQuestion("");
    } catch (failure) {
      setError(signal.aborted ? "已停止本轮评议，问题仍保留在输入框。" : failure instanceof Error ? failure.message : "评议未完成，请重试。");
    } finally {
      if (active.current === controller) active.current = null;
      setPendingTurn(undefined); setProgress("");
    }
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.trim() && !busy && restored && !loading) setDialog("send");
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--mobile-nav-offset))] min-w-0 flex-col text-[#2C2620]">
      <header className="workspace-header sticky top-0 z-10 border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3"><MessagesSquare size={23} aria-hidden="true" className="shrink-0 text-[#6E5945]" /><h1 className="text-lg font-semibold sm:text-xl">艺术评议</h1></div>
          <button type="button" onClick={() => setDialog("reset")} disabled={busy || !restored || (!turns.length && !ids.length && !question)} className={reviewSecondary}><Plus size={16} aria-hidden="true" /> 新对话</button>
        </div>
      </header>

      <section aria-label="评议对话" className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-8 sm:py-8">
        {restored && !turns.length && !pendingTurn && (
          <div className="space-y-3 border-y border-[#B8AD9D] py-5">
            <h2 className="text-base font-semibold">{reviewSelection(selected).summary || "从一个问题开始"}</h2>
            <div className="flex flex-wrap gap-2">
              {starters.map((example) => <button key={example} type="button" onClick={() => { setQuestion(example); composer.current?.focus(); }} className="min-h-11 rounded-lg border border-[#A89E90] bg-[#F2EEE4] px-3 py-2 text-left text-sm hover:bg-[#E8E2D5]">{example}</button>)}
            </div>
          </div>
        )}
        <ol className="space-y-4">
          {[...turns, ...(pendingTurn ? [pendingTurn] : [])].map((turn, index) => (
            <li key={index} className={`min-w-0 rounded-lg border px-3 py-3 sm:px-4 ${turn.role === "user" ? "ml-5 border-[#C7BBAA] bg-[#EBE3D5] sm:ml-12" : "mr-2 border-[#B7BEB0] bg-[#F8F8F0] sm:mr-8"}`}>
              <p className="mb-2 text-xs font-semibold text-[#4A5147]">{turn.role === "user" ? "你" : "艺术评议 AI"}</p>
              {turn.role === "user" ? <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere] sm:text-base">{turn.text}</p> : (
                <div className="chat-markdown space-y-3 text-sm leading-relaxed sm:text-base [&_h2]:mt-3 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ul]:list-disc [&_li]:ml-5">
                  <Markdown skipHtml allowedElements={["p", "strong", "em", "ul", "ol", "li", "h1", "h2", "h3", "h4", "code", "pre", "blockquote", "br", "hr"]} unwrapDisallowed>{turn.text}</Markdown>
                </div>
              )}
              {turn.scope && <p className="mt-2 text-xs text-[#5C5448]">本轮资料：{turn.scope}</p>}
            </li>
          ))}
        </ol>
        <div ref={end} className="min-h-px" />
      </section>

      <div className="workspace-bottom-bar sticky z-10 border-t">
        <form onSubmit={review} className="mx-auto w-full max-w-5xl space-y-2 px-4 py-2.5 sm:px-8 sm:py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setDialog("picker")} disabled={busy || !restored} className={reviewSecondary}><FolderOpen size={17} aria-hidden="true" /> 添加分析对象</button>
            {ids.length > 0 && <details className="min-w-24 flex-1 text-sm text-[#4A4238] open:order-last open:basis-full"><summary className="min-h-10 cursor-pointer py-2">已选 {ids.length} 项</summary><ul className="grid max-h-36 gap-1 overflow-y-auto border-t border-[#C8C2B8] py-1 sm:grid-cols-2">
              {ids.map((id, i) => {
                const item = allItems.get(id);
                return <li key={id} className="flex min-w-0 items-center gap-2">
                  {!!item?.images.length && <div className="size-14 shrink-0"><PhotoPreview images={item.images} title={item.title} thumbnail /></div>}
                  <span className="min-w-0 flex-1 truncate" title={item?.title}>{i + 1}. {item?.title ?? (loading ? "正在读取" : "资料不可用")}</span>
                  <button type="button" disabled={busy} aria-label={`移除：${item?.title ?? "不可用资料"}`} title="移除" className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-[#E8E2D5]" onClick={() => changeSelection(ids.filter((item) => item !== id))}><X size={15} aria-hidden="true" /></button>
                </li>;
              })}
            </ul></details>}
          </div>
          {error && <p role="alert" className="text-sm text-[#8B312B]">{error}</p>}
          {storageWarning && <p role="status" className="text-xs text-[#8B312B]">浏览器未能保存对话，刷新可能会丢失。</p>}
          <div className="flex min-w-0 items-end gap-2">
            <textarea ref={composer} value={question} onChange={(event) => setQuestion(event.target.value)} disabled={busy} maxLength={reviewQuestionLimit} rows={2} placeholder="输入你想讨论的创作问题" aria-label="创作问题" className="min-h-12 min-w-0 flex-1 resize-y rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 py-2 text-base placeholder:text-[#6E6255]" />
            {busy ? <button type="button" aria-label="停止评议" title="停止评议" onClick={() => active.current?.abort()} className={`${reviewSecondary} size-11`}><Square size={16} aria-hidden="true" /></button> : <button type="submit" aria-label="发送问题" title="发送问题" disabled={!restored || loading || !question.trim()} className={`${reviewPrimary} size-11`}><Send size={17} aria-hidden="true" /></button>}
          </div>
          {busy && <p role="status" className="flex items-center gap-2 text-xs text-[#5C5448]"><Loader2 size={14} aria-hidden="true" className="animate-spin" />{progress}</p>}
        </form>
      </div>

      {dialog === "picker" && <ReviewPicker collections={collections} previous={ids.flatMap((id) => allItems.get(id)?.photos?.map((photo) => photo.id) ?? [id])} loading={loading} onRetry={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1); }} onSave={(next) => { changeSelection(next); close(); }} onClose={close} />}
      {dialog === "send" && (
        <ReviewDialog title="确认发送给 DeepSeek" onClose={close}>
          <p className="text-sm leading-relaxed">本轮会发送问题、最近 {Math.min(turns.length, reviewHistoryLimit)} 条历史消息，以及下列 {selected.length} 项已选资料中的文字和至多 {plannedImages} 张压缩图片。原图不会替换或公开。</p>
          {selected.length > 0 && <ul aria-label="本轮发送资料" className="my-3 max-h-[35dvh] space-y-2 overflow-y-auto border-y border-[#C8C2B8] py-2 text-sm">
            {selected.map((item, i) => <li key={item.id} className="flex items-center gap-2 [overflow-wrap:anywhere]">
              {!!item.images.length && <div className="size-20 shrink-0"><PhotoPreview images={item.images} title={item.title} thumbnail /></div>}
              <span>{i + 1}. {item.source} · {item.space} · {item.title}</span>
            </li>)}
          </ul>}
          <p className="mt-2 text-xs leading-relaxed text-[#5C5448]">大组选取会分批处理。无法读取的外链或非图片附件不会发送。</p>
          {missing > 0 && <p role="status" className="mt-2 text-sm text-[#8B312B]">另有 {missing} 项资料无法读取，本轮将跳过。</p>}
          {requiresCode && <label className="mt-3 block text-sm">评议访问码<input type="password" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" className="mt-1 block min-h-11 w-full rounded-lg border border-[#A89E90] bg-[#FAF7F2] px-3 text-base" /></label>}
          <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={close} className={reviewSecondary}>取消</button><button type="button" onClick={() => void send()} disabled={requiresCode && !code.trim()} className={reviewPrimary}>确认并发送</button></div>
        </ReviewDialog>
      )}
      {dialog === "reset" && <ReviewDialog title="开始新对话？" onClose={close}><p className="text-sm">会清空当前对话和选取，不会删除作品或灵感素材。</p><div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={close} className={reviewSecondary}>取消</button><button type="button" onClick={() => { setTurns([]); setIds([]); setQuestion(""); setError(""); persist([], []); close(); }} className={reviewPrimary}>开始新对话</button></div></ReviewDialog>}
    </div>
  );
}
