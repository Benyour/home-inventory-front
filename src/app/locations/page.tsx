"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  createLocation,
  deleteLocation,
  getLocations,
  isUnauthorizedError,
  logout,
  updateLocation,
  type Location,
} from "@/lib/api";

type LocationFormState = {
  name: string;
  description: string;
  parentId: string;
};

const DEFAULT_FORM: LocationFormState = {
  name: "",
  description: "",
  parentId: "",
};

function flattenLocations(nodes: Location[], depth = 0): Array<Location & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...(node.children ? flattenLocations(node.children, depth + 1) : []),
  ]);
}

export default function LocationsPage() {
  const router = useRouter();
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<LocationFormState>(DEFAULT_FORM);

  const flatOptions = useMemo(() => flattenLocations(locations), [locations]);

  const fetchData = () => {
    setLoading(true);
    getLocations()
      .then(setLocations)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载位置失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setEditingId(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("请输入位置名称");
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      parentId: form.parentId ? form.parentId : null,
    };

    const action = editingId ? updateLocation(editingId, payload) : createLocation(payload);

    action
      .then(() => {
        resetForm();
        fetchData();
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "保存失败，请稍后重试";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleEdit = (location: Location) => {
    setEditingId(location.id);
    setForm({
      name: location.name,
      description: location.description ?? "",
      parentId: location.parentId ?? "",
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("确定要删除这个位置吗？如果存在子位置或库存，将无法删除。")) {
      return;
    }

    setLoading(true);
    deleteLocation(id)
      .then(fetchData)
      .catch(async (err) => {
        const message = (err as Error).message ?? "删除失败，请稍后重试";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  return (
    <main className="relative min-h-screen px-6 pb-12 pt-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-sky-500/10 via-transparent to-indigo-500/10" />
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Location</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">存放位置管理</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              记录物品存放区域，支持父子层级，帮助家人快速找到物品。
            </p>
          </div>
          <Button variant="secondary" onClick={() => resetForm()}>
            新建位置
          </Button>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2fr,3fr]">
          <form
            className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            onSubmit={handleSubmit}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "编辑位置" : "创建新位置"}
              </h2>
              <p className="mt-1 text-xs text-slate-300/70">
                建议以“房间-位置”的方式记录，例如“厨房-橱柜上层”。
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="location-name">
                位置名称
              </label>
              <input
                id="location-name"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                placeholder="例如：厨房-橱柜上层"
                value={form.name}
                onChange={(event) => setForm((state) => ({ ...state, name: event.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="location-desc">
                位置说明（可选）
              </label>
              <textarea
                id="location-desc"
                className="h-24 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                placeholder="可补充更详细的存放提示"
                value={form.description}
                onChange={(event) =>
                  setForm((state) => ({ ...state, description: event.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="location-parent">
                父级位置（可选）
              </label>
              <select
                id="location-parent"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                value={form.parentId}
                onChange={(event) =>
                  setForm((state) => ({ ...state, parentId: event.target.value }))
                }
              >
                <option value="">无父级（顶级位置）</option>
                {flatOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {"".padStart(option.depth * 2, "　")}
                    {option.name}
                  </option>
                ))}
              </select>
            </div>

            {error ? (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                {error}
              </p>
            ) : null}

            <div className="flex gap-3">
              <Button className="flex-1" isLoading={isLoading} type="submit">
                {editingId ? "保存修改" : "创建位置"}
              </Button>
              {editingId ? (
                <Button className="flex-1" type="button" variant="ghost" onClick={resetForm}>
                  取消
                </Button>
              ) : null}
            </div>
          </form>

          <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
              <h2 className="text-lg font-semibold text-white">位置列表</h2>
              {isLoading ? <span className="text-xs text-slate-300/70">加载中…</span> : null}
            </div>
            <ul className="divide-y divide-white/5">
              {flatOptions.length === 0 ? (
                <li className="px-6 py-12 text-center text-sm text-slate-300/70">暂无位置</li>
              ) : (
                flatOptions.map((location) => (
                  <li
                    key={location.id}
                    className="flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-white/5 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {"".padStart(location.depth * 2, "　")}
                        {location.name}
                      </p>
                      <p className="text-xs text-slate-300/60">
                        {location.parentId
                          ? `上级：${
                              flatOptions.find((option) => option.id === location.parentId)?.name ??
                              "未知"
                            }`
                          : "顶级位置"}
                      </p>
                      {location.description ? (
                        <p className="mt-1 text-xs text-slate-300/60">{location.description}</p>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => handleEdit(location)}>
                        编辑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(location.id)}
                      >
                        删除
                      </Button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}

