import { Sidebar } from "@/components/sidebar";
import { JournalContent } from "@/components/journal/journal-content";

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ space?: string | string[] }> }) {
  const { space } = await searchParams;
  return (
    <div className="workspace-shell flex min-h-dvh w-full">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <JournalContent key={typeof space === "string" ? `space:${space}` : "spaces"} spaceId={typeof space === "string" ? space : undefined} requiresCode={Boolean(process.env.ART_REVIEW_ACCESS_CODE)} />
      </main>
    </div>
  );
}
