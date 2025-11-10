"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  createCategory,
  deleteCategory,
  getCategories,
  isUnauthorizedError,
  logout,
  updateCategory,
  type Category,
} from "@/lib/api";

type CategoryFormState = {
  name: string;
  parentId: string;
  sortOrder: string;
};

const DEFAULT_FORM: CategoryFormState = {
  name: "",
  parentId: "",
  sortOrder: "",
};

function flattenCategories(nodes: Category[], depth = 0): Array<Category & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...(node.children ? flattenCategories(node.children, depth + 1) : []),
  ]);
}

export default function CategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryFormState>(DEFAULT_FORM);

  const flatOptions = useMemo(() => flattenCategories(categories), [categories]);

  const fetchData = () => {
    setLoading(true);
    getCategories()
      .then(setCategories)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载分类失败";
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
      setError("请输入分类名称");
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      name: form.name.trim(),
      parentId: form.parentId ? form.parentId : null,
      sortOrder: form.sortOrder ? Number(form.sortOrder) : undefined,
    };

    const action = editingId ? updateCategory(editingId, payload) : createCategory(payload);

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

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setForm({
      name: category.name,
      parentId: category.parentId ?? "",
      sortOrder: category.sortOrder ? String(category.sortOrder) : "",
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("确定要删除这个分类吗？如果存在子分类或关联物品，将无法删除。")) {
      return;
    }

    setLoading(true);
    deleteCategory(id)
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
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(129,140,248,0.2),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-fuchsia-500/10" />
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Category</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">分类管理</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              维护家庭物品的分类层级，帮助家人快速定位与整理。
            </p>
          </div>
          <Button variant="secondary" onClick={() => resetForm()}>
            新建分类
          </Button>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2fr,3fr]">
          <form
            className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            onSubmit={handleSubmit}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "编辑分类" : "创建新分类"}
              </h2>
              <p className="mt-1 text-xs text-slate-300/70">
                填写分类名称，可选择父级分类与排序。
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="category-name">
                分类名称
              </label>
              <input
                id="category-name"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                placeholder="例如：食品"
                value={form.name}
                onChange={(event) => setForm((state) => ({ ...state, name: event.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="category-parent">
                父级分类（可选）
              </label>
              <select
                id="category-parent"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                value={form.parentId}
                onChange={(event) =>
                  setForm((state) => ({ ...state, parentId: event.target.value }))
                }
              >
                <option value="">无父级（一级分类）</option>
                {flatOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {"".padStart(option.depth * 2, "　")}
                    {option.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="category-sort">
                排序（数字越小越靠前，可选）
              </label>
              <input
                id="category-sort"
                type="number"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                placeholder="例如：1"
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((state) => ({ ...state, sortOrder: event.target.value }))
                }
              />
            </div>

            {error ? (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                {error}
              </p>
            ) : null}

            <div className="flex gap-3">
              <Button className="flex-1" isLoading={isLoading} type="submit">
                {editingId ? "保存修改" : "创建分类"}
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
              <h2 className="text-lg font-semibold text-white">分类列表</h2>
              {isLoading ? <span className="text-xs text-slate-300/70">加载中…</span> : null}
            </div>
            <ul className="divide-y divide-white/5">
              {flatOptions.length === 0 ? (
                <li className="px-6 py-12 text-center text-sm text-slate-300/70">暂无分类</li>
              ) : (
                flatOptions.map((category) => (
                  <li
                    key={category.id}
                    className="flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-white/5 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {"".padStart(category.depth * 2, "　")}
                        {category.name}
                      </p>
                      <p className="text-xs text-slate-300/60">
                        {category.parentId
                          ? `父级：${
                              flatOptions.find((option) => option.id === category.parentId)?.name ??
                              "未知"
                            }`
                          : "一级分类"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => handleEdit(category)}>
                        编辑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(category.id)}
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

