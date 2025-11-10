"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getDashboardSnapshot, getProfile, logout } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getProfile>> | null>(null);
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getDashboardSnapshot>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([getProfile(), getDashboardSnapshot()])
      .then(([user, stats]) => {
        if (!isMounted) return;
        setProfile(user);
        setSnapshot(stats);
      })
      .catch((err) => {
        if (!isMounted) return;
        const message = (err as Error).message ?? "无法加载数据，请重新登录";
        setError(message);
        if (message.includes("Unauthorized") || message.includes("未登录")) {
          logout().finally(() => router.push("/login"));
        }
      })
      .finally(() => {
        if (!isMounted) return;
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <main className="relative min-h-screen px-6 pb-12 pt-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-fuchsia-500/10" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.4em] text-slate-300/70">
              Home Inventory Manager
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white md:text-4xl">
              {profile ? `你好，${profile.name}` : "家庭物品管家"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300/80">
              通过简洁优雅的界面，掌握家中物品的收纳、采购与使用。一切数据实时同步，让管理变得轻松愉悦。
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => router.push("/purchase-records")}>快速录入采购</Button>
            <Button onClick={() => router.push("/usage-records")}>记录一次使用</Button>
          </div>
        </header>

        <section className="grid gap-6 md:grid-cols-4">
          {[
            {
              label: "物品总数",
              value: snapshot?.totalItems ?? "-",
              accent: "from-indigo-500/80 to-transparent",
            },
            {
              label: "低库存",
              value: snapshot?.lowStockCount ?? "-",
              accent: "from-amber-500/80 to-transparent",
            },
            {
              label: "已确认采购",
              value: snapshot?.confirmedPurchases ?? "-",
              accent: "from-emerald-500/80 to-transparent",
            },
            {
              label: "近期使用次数",
              value: snapshot?.recentUsage ?? "-",
              accent: "from-fuchsia-500/80 to-transparent",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.accent}`}
              />
              <div className="relative z-10">
                <p className="text-sm text-slate-200/70">{item.label}</p>
                <p className="mt-3 text-3xl font-semibold text-white">{item.value}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h2 className="text-lg font-semibold text-white">日常操作</h2>
            <p className="mt-2 text-sm text-slate-300/80">
              快速跳转到常用模块，保持对家庭物品的掌控。
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {[
                { href: "/categories", label: "分类管理", desc: "建立层级分类" },
                { href: "/locations", label: "存放位置", desc: "记录物品位置" },
                { href: "/items", label: "物品总览", desc: "维护物品信息" },
                { href: "/stock", label: "库存看板", desc: "调整库存阈值" },
              ].map((link) => (
                <Link
                  key={link.href}
                  className="group rounded-2xl border border-white/5 bg-white/5 px-5 py-4 transition-all hover:-translate-y-1 hover:border-white/20 hover:bg-white/10"
                  href={link.href}
                >
                  <p className="text-sm font-medium text-white">{link.label}</p>
                  <p className="mt-1 text-xs text-slate-300/70 group-hover:text-slate-200/80">
                    {link.desc}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h2 className="text-lg font-semibold text-white">账户概览</h2>
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/5 bg-black/20 p-4">
              <div className="space-y-1">
                <p className="text-sm text-slate-300/70">当前用户</p>
                <p className="text-base font-semibold text-white">
                  {profile?.name ?? (loading ? "加载中…" : "未登录")}
                </p>
                {profile ? (
                  <p className="text-xs text-slate-300/60">{profile.email}</p>
                ) : null}
              </div>
              <Button variant="ghost" onClick={handleLogout}>
                退出登录
              </Button>
            </div>

            {error ? (
              <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </p>
            ) : null}

            {!error && !loading ? (
              <p className="mt-4 text-xs text-slate-300/60">
                这是一个演示首页，待后续模块完善后可以展示更多统计、提醒与快捷操作。
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
