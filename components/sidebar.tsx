"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Images,
  MessagesSquare,
  Settings,
  House,
} from "lucide-react";

const navItems = [
  {
    name: "灵感积累",
    href: "/journal",
    icon: BookOpen,
    description: "创作素材库",
  },
  {
    name: "我的作品",
    href: "/portfolio",
    icon: Images,
    description: "个人作品集",
  },
  {
    name: "艺术评议",
    href: "/art-review",
    icon: MessagesSquare,
    description: "作品与素材对话",
  },
];

const mobileNavItems = [
  { name: "首页", href: "/", icon: House },
  ...navItems,
  { name: "设置", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="移动导航"
        className="mobile-nav fixed inset-x-0 bottom-0 z-40 bg-[#E8E2D5] shadow-[0_-1px_0_#C8C2B8] lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {mobileNavItems.map(({ name, href, icon: Icon }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 border-t-2 px-0.5 text-center text-xs focus-visible:outline focus-visible:outline-offset-[-3px] focus-visible:outline-[#6E5945] ${
                  isActive ? "border-[#6E5945] bg-[#DAD3C4] font-semibold text-[#2C2620]" : "border-transparent text-[#5C5448]"
                }`}
              >
                <Icon size={20} aria-hidden="true" className="shrink-0" />
                <span>{name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <aside
        className="sticky top-0 z-40 hidden h-dvh w-64 shrink-0 flex-col border-r border-r-[#C8C2B8] bg-[#E8E2D5] lg:flex"
      >
        {/* Logo */}
        <div className="p-6 border-b-[3px] border-b-[#1A1208]">
          <Link href="/" className="flex items-center gap-3 group" aria-current={pathname === "/" ? "page" : undefined}>
            <div className="w-10 h-10 bg-[#B5A898] flex items-center justify-center">
              <span className="text-[#F0ECD8] text-xl font-semibold">画</span>
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-[#2C2620] transition-colors">
                画境
              </h1>
              <p className="text-xs font-medium text-[#5C5448]">个人创作空间</p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav aria-label="主导航" className="flex-1 p-4 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`
                  flex items-center gap-3 px-4 py-3 border-l-4 transition-all duration-200
                  ${
                    isActive
                      ? "border-l-[#8E8478] bg-[rgba(196,132,60,0.15)] text-[#2C2620] font-medium"
                      : "border-l-transparent text-[#5C5448] hover:text-[#2C2620]"
                  }
                `}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-base truncate">{item.name}</p>
                  <p className="text-xs opacity-60 truncate">{item.description}</p>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-t-[#1A1208]">
          <Link
            href="/settings"
            aria-current={pathname === "/settings" ? "page" : undefined}
            className={`
              flex items-center gap-3 px-4 py-3 border-l-4 transition-all duration-200
              ${
                pathname === "/settings"
                  ? "border-l-[#8E8478] bg-[rgba(196,132,60,0.15)] text-[#2C2620] font-medium"
                  : "border-l-transparent text-[#5C5448] hover:text-[#2C2620]"
              }
            `}
          >
            <Settings className="w-5 h-5" />
            <span className="text-base">设置</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
