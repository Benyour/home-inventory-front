"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  createItem,
  deleteItem,
  getCategories,
  getItems,
  getLocations,
  isUnauthorizedError,
  logout,
  updateItem,
  type Category,
  type Item,
  type ListResult,
  type Location,
} from "@/lib/api";

type ItemFormState = {
  name: string;
  categoryId: string;
  unit: string;
  brand: string;
  specification: string;
  defaultLocationId: string;
  shelfLifeDays: string;
  remarks: string;
};

const DEFAULT_FORM: ItemFormState = {
  name: "",
  categoryId: "",
  unit: "",
  brand: "",
  specification: "",
  defaultLocationId: "",
  shelfLifeDays: "",
  remarks: "",
};

export default function ItemsPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [itemsResult, setItemsResult] = useState<ListResult<Item> | null>(null);
  const [filters, setFilters] = useState({ keyword: "", categoryId: "", locationId: "" });
  const [form, setForm] = useState<ItemFormState>(DEFAULT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryOptions = useMemo(() => categories, [categories]);
  const locationOptions = useMemo(() => locations, [locations]);

  const fetchItemsList = (params = filters) => {
    setLoading(true);
    getItems({
      page: 1,
      limit: 20,
      keyword: params.keyword || undefined,
      categoryId: params.categoryId || undefined,
      locationId: params.locationId || undefined,
    })
      .then(setItemsResult)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载物品失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    Promise.all([getCategories(), getLocations()])
      .then(([cat, loc]) => {
        setCategories(cat);
        setLocations(loc);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载基础数据失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      });

    fetchItemsList(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setEditingId(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("请输入物品名称");
      return;
    }
    if (!form.categoryId) {
      setError("请选择分类");
      return;
    }
    if (!form.unit.trim()) {
      setError("请填写单位，例如“个/瓶/包”");
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      unit: form.unit.trim(),
      brand: form.brand.trim() || undefined,
      specification: form.specification.trim() || undefined,
      defaultLocationId: form.defaultLocationId || null,
      shelfLifeDays: form.shelfLifeDays ? Number(form.shelfLifeDays) : null,
      remarks: form.remarks.trim() || undefined,
    };

    const action = editingId ? updateItem(editingId, payload) : createItem(payload);

    action
      .then(() => {
        resetForm();
        fetchItemsList(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "保存失败，请稍后再试";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleEdit = (item: Item) => {
    setEditingId(item.id);
    setForm({
      name: item.name ?? "",
      categoryId: item.categoryId ?? "",
      unit: item.unit ?? "",
      brand: item.brand ?? "",
      specification: item.specification ?? "",
      defaultLocationId: item.defaultLocationId ?? "",
      shelfLifeDays: item.shelfLifeDays ? String(item.shelfLifeDays) : "",
      remarks: item.remarks ?? "",
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("确定要删除这个物品吗？如果存在库存或记录，将无法删除。")) {
      return;
    }

    setLoading(true);
    deleteItem(id)
      .then(() => fetchItemsList(filters))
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

  const handleFilterSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    fetchItemsList(filters);
  };

  return (
    <main className="relative min-h-screen px-6 pb-12 pt-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(14,165,233,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-sky-500/15 via-transparent to-emerald-500/10" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Items</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">物品信息管理</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              维护家中所有物品的信息，让采购与整理更有条理。
            </p>
          </div>
          <Button variant="secondary" onClick={() => resetForm()}>
            新建物品
          </Button>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2.1fr,3fr]">
          <form
            className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            onSubmit={handleSubmit}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "编辑物品" : "添加新物品"}
              </h2>
              <p className="mt-1 text-xs text-slate-300/70">
                最少填写名称、分类和单位，其余字段可根据需要补充。
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="item-name">
                物品名称
              </label>
              <input
                id="item-name"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                placeholder="例如：大米"
                value={form.name}
                onChange={(event) => setForm((state) => ({ ...state, name: event.target.value }))}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-category">
                  所属分类
                </label>
                <select
                  id="item-category"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  value={form.categoryId}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, categoryId: event.target.value }))
                  }
                >
                  <option value="">请选择分类</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-unit">
                  单位
                </label>
                <input
                  id="item-unit"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  placeholder="例如：kg / 包 / 瓶"
                  value={form.unit}
                  onChange={(event) => setForm((state) => ({ ...state, unit: event.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-brand">
                  品牌（可选）
                </label>
                <input
                  id="item-brand"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  placeholder="例如：金龙鱼"
                  value={form.brand}
                  onChange={(event) => setForm((state) => ({ ...state, brand: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-spec">
                  规格（可选）
                </label>
                <input
                  id="item-spec"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  placeholder="例如：5kg装"
                  value={form.specification}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, specification: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-location">
                  默认存放位置（可选）
                </label>
                <select
                  id="item-location"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  value={form.defaultLocationId}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, defaultLocationId: event.target.value }))
                  }
                >
                  <option value="">无默认位置</option>
                  {locationOptions.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="item-shelf">
                  保质期（天，可选）
                </label>
                <input
                  id="item-shelf"
                  type="number"
                  min={0}
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                  placeholder="例如：180"
                  value={form.shelfLifeDays}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, shelfLifeDays: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="item-remarks">
                备注（可选）
              </label>
              <textarea
                id="item-remarks"
                className="h-24 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                placeholder="记录使用频率、采购习惯等信息"
                value={form.remarks}
                onChange={(event) => setForm((state) => ({ ...state, remarks: event.target.value }))}
              />
            </div>

            {error ? (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                {error}
              </p>
            ) : null}

            <div className="flex gap-3">
              <Button className="flex-1" isLoading={isLoading} type="submit">
                {editingId ? "保存修改" : "添加物品"}
              </Button>
              {editingId ? (
                <Button className="flex-1" type="button" variant="ghost" onClick={resetForm}>
                  取消
                </Button>
              ) : null}
            </div>
          </form>

          <div className="space-y-6">
            <form
              className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
              onSubmit={handleFilterSubmit}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-end">
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="filter-keyword">
                    搜索
                  </label>
                  <input
                    id="filter-keyword"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                    placeholder="按名称、品牌搜索"
                    value={filters.keyword}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, keyword: event.target.value }))
                    }
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="filter-category">
                    分类
                  </label>
                  <select
                    id="filter-category"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                    value={filters.categoryId}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, categoryId: event.target.value }))
                    }
                  >
                    <option value="">全部分类</option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="filter-location">
                    默认位置
                  </label>
                  <select
                    id="filter-location"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                    value={filters.locationId}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, locationId: event.target.value }))
                    }
                  >
                    <option value="">全部位置</option>
                    {locationOptions.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </div>
                <Button className="md:w-32" type="submit" variant="secondary">
                  筛选
                </Button>
              </div>
            </form>

            <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-6 py-4">
                <h2 className="text-lg font-semibold text-white">
                  物品列表（{itemsResult?.total ?? 0}）
                </h2>
                {isLoading ? <span className="text-xs text-slate-300/70">加载中…</span> : null}
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm text-slate-200/90">
                  <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-300/70">
                    <tr>
                      <th className="px-6 py-3">名称</th>
                      <th className="px-6 py-3">分类</th>
                      <th className="px-6 py-3">单位</th>
                      <th className="px-6 py-3">默认位置</th>
                      <th className="px-6 py-3">品牌/规格</th>
                      <th className="px-6 py-3">保质期</th>
                      <th className="px-6 py-3">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {itemsResult && itemsResult.items.length > 0 ? (
                      itemsResult.items.map((item) => (
                        <tr key={item.id} className="hover:bg-white/5">
                          <td className="px-6 py-4 text-white">{item.name}</td>
                          <td className="px-6 py-4">{item.category?.name ?? "-"}</td>
                          <td className="px-6 py-4">{item.unit}</td>
                          <td className="px-6 py-4">{item.defaultLocation?.name ?? "-"}</td>
                          <td className="px-6 py-4">
                            {[item.brand, item.specification].filter(Boolean).join(" / ") || "-"}
                          </td>
                          <td className="px-6 py-4">
                            {item.shelfLifeDays ? `${item.shelfLifeDays} 天` : "-"}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-2">
                              <Button size="sm" variant="secondary" onClick={() => handleEdit(item)}>
                                编辑
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDelete(item.id)}
                              >
                                删除
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="px-6 py-12 text-center text-sm text-slate-300/70" colSpan={7}>
                          暂无物品记录，可在左侧创建。
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

