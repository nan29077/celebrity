"use client";
import { Brand } from "@/components/brand";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useMemo } from "react";
import { cn } from "@/lib/cn";
import type { NavItem } from "@/lib/nav";
import { logoutAction } from "@/lib/actions/auth-actions";
import { NavIcon, IconMenu, IconX, IconLogOut, IconUser } from "@/components/icons";

export function AppShell({
  nav,
  userName,
  roleLabel,
  children,
}: {
  nav: NavItem[];
  userName: string;
  roleLabel: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const activeHref = useMemo(() => {
    let best = "";
    for (const item of nav) {
      if (pathname === item.href) return item.href;
      if (pathname.startsWith(item.href + "/") && item.href.length > best.length) {
        best = item.href;
      }
    }
    return best;
  }, [nav, pathname]);

  const isActive = (href: string) => href !== "" && href === activeHref;

  const bottomItems = nav.slice(0, 5);

  const Logo = (
    <Link href="/" className="flex items-center gap-1 text-2xl font-black tracking-tight">
      <Brand light />
    </Link>
  );

  const SidebarNav = ({ onClose }: { onClose?: () => void }) => {
    let lastGroup: string | undefined = undefined;

    return (
      <nav className="space-y-0.5">
        {nav.map((item) => {
          const active = isActive(item.href);
          const showGroupHeader = item.group && item.group !== lastGroup;
          if (showGroupHeader) lastGroup = item.group;

          return (
            <div key={item.href}>
              {showGroupHeader && (
                <div className="mt-5 mb-1 px-3 text-[10px] font-bold uppercase tracking-widest text-white/40">
                  {item.group}
                </div>
              )}
              <Link
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-accent-400/10 text-accent-500"
                    : "text-white/60 hover:bg-white/10 hover:text-white"
                )}
              >
                <NavIcon
                  name={item.icon}
                  size={16}
                  className={active ? "text-accent-500" : "text-white/40"}
                />
                {item.label}
              </Link>
            </div>
          );
        })}
      </nav>
    );
  };

  const ProfileSection = () => (
    <div className="border-t border-white/10 pt-4 mt-2">
      <div className="flex items-center gap-3 px-3 py-2 mb-1">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-400/20">
          <IconUser size={14} className="text-accent-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">{userName}</div>
          <div className="text-xs text-white/50">{roleLabel}</div>
        </div>
      </div>
      <form action={logoutAction}>
        <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/50 hover:bg-white/10 hover:text-white transition">
          <IconLogOut size={15} className="text-white/40" />
          로그아웃
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex bg-[#14121a]">
      {/* 데스크탑 사이드바 */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#1d1924] p-4 lg:flex h-screen sticky top-0 overflow-hidden">
        <div className="px-2 py-3">{Logo}</div>
        <div className="mt-4 flex-1 overflow-y-auto scrollbar-hide custom-scrollbar">
          <SidebarNav />
        </div>
        {/* 하단 고정 프로필/로그아웃 */}
        <div className="shrink-0">
          <ProfileSection />
        </div>
      </aside>

      {/* 모바일 상단바 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#1d1924]/95 px-4 py-3 backdrop-blur lg:hidden">
          {Logo}
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-white/60 hover:bg-white/10"
            aria-label="메뉴 열기"
          >
            <IconMenu size={20} />
          </button>
        </header>

        {/* 모바일 드로어 */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <div className="absolute right-0 top-0 flex h-full w-72 flex-col bg-[#1d1924] shadow-2xl">
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
                {Logo}
                <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-white/40 hover:bg-white/10">
                  <IconX size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <SidebarNav onClose={() => setOpen(false)} />
              </div>
              <div className="shrink-0 px-4 pb-6">
                <ProfileSection />
              </div>
            </div>
          </div>
        )}

        {/* 메인 콘텐츠 */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 bg-[#14121a] custom-scrollbar">{children}</main>

        {/* 모바일 하단탭 */}
        <nav className="sticky bottom-0 z-20 flex border-t border-white/10 bg-[#1d1924] lg:hidden">
          {bottomItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition",
                  active ? "text-accent-500" : "text-white/40"
                )}
              >
                <NavIcon
                  name={item.icon}
                  size={20}
                  className={active ? "text-accent-500" : "text-white/40"}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
