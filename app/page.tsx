import { Sidebar } from "@/components/sidebar";
import { HomeContent } from "@/components/home-content";

export default function Home() {
  return (
    <div className="workspace-shell flex min-h-dvh w-full">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <HomeContent />
      </main>
    </div>
  );
}
