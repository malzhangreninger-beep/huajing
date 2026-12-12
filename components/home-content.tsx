"use client";

import Link from "next/link";
import { BookOpen, Images, MessagesSquare, ArrowRight } from "lucide-react";
import { DailyArtRecommendation } from "@/components/daily-art-recommendation";

const features = [
  {
    title: "灵感积累",
    description: "把触动你的图像、文字和随手记下的想法，收进自己的创作素材库。",
    icon: BookOpen,
    href: "/journal",
    color: "canvas-card",
    borderColor: "border-[#A89E90]",
  },
  {
    title: "我的作品",
    description: "收藏自己的作品原图和创作笔记，慢慢整理成一份个人作品集。",
    icon: Images,
    href: "/portfolio",
    color: "canvas-card",
    borderColor: "border-[#A89E90]",
  },
  {
    title: "艺术评议",
    description: "带上你的作品和灵感素材，讨论风格、艺术史参考与下一步修改。",
    icon: MessagesSquare,
    href: "/art-review",
    color: "canvas-card",
    borderColor: "border-[#A89E90]",
  },
];

export function HomeContent() {
  return (
    <div className="px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 sm:p-8 lg:p-12">
      {/* Hero Section */}
      <div className="mx-auto mb-7 max-w-4xl animate-fade-in sm:mb-8">
        <div className="mb-4 text-center sm:mb-6">
          <h1 className="mb-3 text-3xl font-bold text-[#2C2620] sm:text-4xl lg:text-5xl">
            欢迎来到<span className="text-[#2C2620]">画境</span>
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#5C5448] sm:text-lg">
            收集触动你的素材，留存自己的作品，记录创作的来路。
          </p>
        </div>

        <DailyArtRecommendation />
      </div>

      {/* Features Grid */}
      <div className="max-w-5xl mx-auto">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-6 text-center">
          开始创作之旅
        </h2>
        <div className="grid gap-3 md:grid-cols-3 md:gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.href}
                href={feature.href}
                className="group animate-slide-up"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div
                  className={`
                    relative h-full ${feature.color}
                    border ${feature.borderColor} rounded-2xl p-4 sm:p-6
                    transition-all duration-300
                    hover:scale-[1.02] hover:shadow-xl hover:shadow-primary/5
                  `}
                >
                  <div className="mb-2 flex items-start justify-between sm:mb-4">
                    <div className="p-3 rounded-xl bg-background/50 border border-border">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#2C2620] mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-base text-[#4A4238] leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Philosophy Section */}
      <div className="mx-auto mt-10 max-w-3xl text-center animate-fade-in sm:mt-20" style={{ animationDelay: "400ms" }}>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary border border-border mb-6">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse-soft" />
          <span className="text-xs text-muted-foreground">设计理念</span>
        </div>
        <h3 className="text-2xl font-semibold text-foreground mb-4">
          不生成图像，而是激发创作
        </h3>
        <p className="text-muted-foreground leading-relaxed">
          把触动你的素材和自己完成的作品分别留存。回头看时，你既能找到灵感从哪里来，也能看到自己的表达如何变化。
        </p>
      </div>
    </div>
  );
}
