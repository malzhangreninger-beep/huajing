import type { Metadata } from "next";
import { PortfolioContent } from "@/components/portfolio/portfolio-content";
import { Sidebar } from "@/components/sidebar";

export const metadata: Metadata = { title: "我的作品 | 画境" };

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ space?: string | string[] }> }) {
  const { space } = await searchParams;
  const spaceId = typeof space === "string" ? space : undefined;
  return (
    <div className="workspace-shell flex min-h-dvh w-full">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <PortfolioContent key={spaceId === undefined ? "spaces" : `space:${spaceId}`} spaceId={spaceId} requiresCode={Boolean(process.env.ART_REVIEW_ACCESS_CODE)} />
      </main>
    </div>
  );
}
