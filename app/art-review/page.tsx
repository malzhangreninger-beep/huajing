import type { Metadata } from "next";
import { ArtReviewContent } from "@/components/art-review/art-review-content";
import { Sidebar } from "@/components/sidebar";

export const metadata: Metadata = { title: "艺术评议 | 画境" };
export const dynamic = "force-dynamic";

export default function ArtReviewPage() {
  return (
    <div className="workspace-shell flex min-h-dvh w-full">
      <Sidebar />
      <main className="min-w-0 flex-1"><ArtReviewContent requiresCode={Boolean(process.env.ART_REVIEW_ACCESS_CODE)} /></main>
    </div>
  );
}
