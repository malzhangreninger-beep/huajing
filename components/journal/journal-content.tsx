"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createJournal } from "@/app/actions/journal";
import { createClient } from "@/lib/supabase/client";
import type { JournalAttachment } from "@/lib/journal-attachments";
import { discardJournalUploads, uploadJournalAttachments } from "@/lib/journal-attachment-upload";
import {
  changeJournalSpaces, listJournalSpaces, listLocalJournalEntries, localJournalScope, removeLocalJournal, saveLocalJournal,
} from "@/lib/local-journal";
import { applySpaceAction, emptySpaceLayout, placeInSpace, spaceHref, unfiledSpace, type SpaceAction } from "@/lib/collection-spaces";
import { loginEnabled } from "@/lib/login-mode";
import type { JournalMoodFields } from "@/lib/journal-mood";
import { JournalEntry } from "./journal-entry";
import { JournalForm } from "./journal-form";
import { SpaceActionDialog, spacePrimaryButton, SpacesList } from "@/components/collection-spaces";
import { BatchImport } from "@/components/batch-import";
import { ArrowLeft, Plus, BookOpen, FolderPlus } from "lucide-react";

export interface JournalEntryData extends JournalMoodFields {
  id: string;
  content: string;
  tags: string[];
  image_urls: string[];
  attachments?: JournalAttachment[];
  created_at: string;
  journal_feedbacks?: Array<{
    id: string;
    type: string;
    content: string;
    metadata: Record<string, unknown>;
  }>;
}

export function JournalContent({ spaceId, requiresCode }: { spaceId?: string; requiresCode: boolean }) {
  const router = useRouter();
  const [entries, setEntries] = useState<JournalEntryData[]>([]);
  const [layout, setLayout] = useState(emptySpaceLayout);
  const [scope, setScope] = useState(loginEnabled ? undefined : localJournalScope);
  const [spaceAction, setSpaceAction] = useState<SpaceAction>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const uploaded = useRef(new Map<File, JournalAttachment>());

  const fetchEntries = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      if (!loginEnabled) {
        const [result, spaces] = await Promise.all([listLocalJournalEntries(), listJournalSpaces(localJournalScope)]);
        setEntries(result);
        setLayout(spaces);
        return;
      }
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("请先登录");
      const accountScope = `account:${user.id}`;
      const { data, error } = await supabase
        .from("journals")
        .select("*, journal_feedbacks(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setLayout(await listJournalSpaces(accountScope));
      setScope(accountScope);
      setEntries((data ?? []) as JournalEntryData[]);
    } catch (error) {
      console.error("读取日志失败:", error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchEntries();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const openForm = () => {
    if (formOpen) {
      document.getElementById("journal-entry-form")?.scrollIntoView({ block: "start" });
      return;
    }
    setSaveError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    setSaveError("");
    setFormOpen(false);
  };

  const handleAddEntry = (entry: Parameters<typeof saveLocalJournal>[0]) => {
    if (!spaceId || !scope) return;
    setSaveError("");
    const customMood = entry.metadata?.custom_mood;
    startTransition(async () => {
      if (!loginEnabled) {
        try {
          await saveLocalJournal(entry, spaceId);
          closeForm();
          await fetchEntries();
        } catch (error) {
          console.error("保存本地日志失败:", error);
          setSaveError("保存失败，请检查浏览器存储空间后重试。");
        }
        return;
      }
      let attachments: JournalAttachment[];
      try {
        attachments = await uploadJournalAttachments(entry.files, uploaded.current);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "上传失败，请重试。");
        return;
      }
      try {
        const saved = await createJournal(entry.content, entry.imageUrl, attachments, {
          mood: entry.mood,
          customMood: typeof customMood === "string" ? customMood : "",
        });
        for (const file of entry.files) uploaded.current.delete(file);
        closeForm();
        if (spaceId !== unfiledSpace.id) {
          try {
            await changeJournalSpaces(scope, (current) => placeInSpace(current, saved.id, spaceId));
          } catch {
            setDeleteError("素材已保存到「未分类」，未能归入这个空间。");
            router.push(spaceHref("/journal", unfiledSpace.id));
          }
        }
        await fetchEntries();
      } catch (error) {
        console.error("保存日志失败:", error);
        setSaveError("保存失败，请确认已登录后重试。");
      }
    });
  };

  const handleDeleteEntry = async (entry: JournalEntryData) => {
    setDeleteError("");
    if (!loginEnabled) {
      try {
        await removeLocalJournal(entry);
        setLayout(await listJournalSpaces(localJournalScope));
      } catch {
        setDeleteError("无法删除本地日志，请重试。");
        return;
      }
    } else {
      console.log("删除功能待认证后完善");
    }
    setEntries((current) => current.filter(({ id }) => id !== entry.id));
  };

  async function saveSpaceAction(value: string) {
    if (!scope || !spaceAction) return;
    const action = spaceAction;
    const id = action.kind === "create" ? crypto.randomUUID() : "";
    await changeJournalSpaces(scope, (current) => applySpaceAction(current, action, value, id));
    setLayout(await listJournalSpaces(scope));
    setSpaceAction(undefined);
    if (id) router.push(spaceHref("/journal", id));
  }

  const selectedSpace = spaceId === unfiledSpace.id ? unfiledSpace : layout.spaces.find((space) => space.id === spaceId);
  const counts = new Map<string, number>();
  const visibleEntries = entries.filter((entry) => {
    const target = layout.assignments[entry.id] ?? unfiledSpace.id;
    counts.set(target, (counts.get(target) ?? 0) + 1);
    return target === spaceId;
  });
  const tagCount = new Set(visibleEntries.flatMap((entry) => entry.tags ?? [])).size;
  const moodEntries = visibleEntries.filter((entry) => typeof entry.mood === "number");
  const averageMood =
    moodEntries.length > 0
      ? (
          moodEntries.reduce((sum, entry) => sum + (entry.mood ?? 0), 0) /
          moodEntries.length
        ).toFixed(1)
      : "-";

  return (
    <div className="flex min-h-[calc(100dvh-var(--mobile-nav-offset))] flex-col">
      <header className="workspace-header sticky top-0 z-10 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {spaceId ? (
              <Link href="/journal" title="返回空间列表" aria-label="返回空间列表" className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#A89E90] text-[#5C5448] hover:bg-[#E8E2D5]">
                <ArrowLeft size={18} aria-hidden="true" />
              </Link>
            ) : <div className="shrink-0 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
              <BookOpen className="w-5 h-5 text-amber-500" />
            </div>}
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-[#2C2620] [overflow-wrap:anywhere] sm:text-xl">{selectedSpace?.name ?? "灵感积累"}</h1>
              <p className="text-sm text-[#5C5448]">{spaceId ? "灵感积累" : loginEnabled ? "空间分类仅保存在当前浏览器" : "仅保存在当前浏览器"}</p>
            </div>
          </div>
          {!spaceId ? (
            <div className="flex flex-wrap items-center gap-2">
              {!loginEnabled && <BatchImport library={{ kind: "素材", items: entries }} layout={layout} requiresCode={requiresCode} disabled={isLoading || loadError} onImported={fetchEntries} />}
              <button type="button" disabled={isLoading || loadError} onClick={() => setSpaceAction({ kind: "create" })} className={spacePrimaryButton}>
                <FolderPlus size={17} aria-hidden="true" /> 新建空间
              </button>
            </div>
          ) : selectedSpace && (
            <button type="button" onClick={openForm} aria-expanded={formOpen} className={spacePrimaryButton}>
              <Plus size={17} aria-hidden="true" /> 新建记录
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 p-4 sm:p-6 lg:p-8">
        {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
        {selectedSpace && formOpen && (
          <div id="journal-entry-form" className="mb-8 scroll-mt-28" ref={(node) => {
            if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: "start" });
          }}>
            <JournalForm
              onSubmit={handleAddEntry}
              onCancel={() => {
                discardJournalUploads(uploaded.current);
                closeForm();
              }}
              onRemoveFile={(file) => discardJournalUploads(uploaded.current, [file])}
              isSubmitting={isPending}
              error={saveError}
            />
          </div>
        )}

        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">加载中...</div>
        ) : loadError ? (
          <div className="py-20 text-center">
            <p role="alert" className="mb-3 text-sm text-destructive">日志加载失败</p>
            <button type="button" onClick={fetchEntries} className="text-sm font-medium text-[#5C5448] underline">
              重试
            </button>
          </div>
        ) : !spaceId ? (
          <SpacesList basePath="/journal" kind="素材" spaces={layout.spaces} counts={counts} onRename={(space) => setSpaceAction({ kind: "rename", space })} onRemove={(space) => setSpaceAction({ kind: "remove", space })} />
        ) : !selectedSpace ? (
          <p className="py-12 text-center text-sm text-[#5C5448]">这个空间不存在或已被删除。</p>
        ) : visibleEntries.length === 0 && !formOpen ? (
          <div className="py-12 text-center sm:py-20">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-secondary flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">
              这个空间还没有素材
            </h3>
            <button
              onClick={openForm}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>记下第一条灵感</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
            {visibleEntries.map((entry, index) => (
              <div
                key={entry.id}
                className="animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <JournalEntry
                  entry={entry}
                  onDelete={() => void handleDeleteEntry(entry)}
                  onMove={layout.spaces.length ? () => setSpaceAction({ kind: "move", entryId: entry.id, from: spaceId }) : undefined}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedSpace && visibleEntries.length > 0 && (
        <div className="workspace-bottom-bar sticky border-t border-border px-3 py-2 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm sm:gap-x-8">
            <div className="text-muted-foreground">
              共 <span className="text-foreground font-medium">{visibleEntries.length}</span>{" "}
              条记录
            </div>
            <div className="text-muted-foreground">
              <span className="text-foreground font-medium">{tagCount}</span> 个标签
            </div>
            <div className="text-muted-foreground">
              平均情绪{" "}
              <span className="text-foreground font-medium">{averageMood}</span>
            </div>
          </div>
        </div>
      )}
      {spaceAction && <SpaceActionDialog kind="素材" action={spaceAction} spaces={layout.spaces} onSave={saveSpaceAction} onClose={() => setSpaceAction(undefined)} />}
    </div>
  );
}
