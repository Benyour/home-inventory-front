"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  confirmUsageRecord,
  createUsageRecord,
  deleteUsageRecord,
  getItems,
  getLocations,
  getProfile,
  getUsageRecords,
  isUnauthorizedError,
  logout,
  type Item,
  type ListResult,
  type Location,
  type UsageRecord,
} from "@/lib/api";

type UsageFormState = {
  usageDate: string;
  type: string;
  remarks: string;
};

type UsageItemFormState = {
  itemId: string;
  locationId: string;
  quantity: string;
  remarks: string;
};

const DEFAULT_FORM: UsageFormState = {
  usageDate: new Date().toISOString().slice(0, 10),
  type: "daily",
  remarks: "",
};

const DEFAULT_ITEM: UsageItemFormState = {
  itemId: "",
  locationId: "",
  quantity: "",
  remarks: "",
};

export default function UsageRecordsPage() {
  const router = useRouter();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [form, setForm] = useState<UsageFormState>(DEFAULT_FORM);
  const [formItems, setFormItems] = useState<UsageItemFormState[]>([DEFAULT_ITEM]);
  const [records, setRecords] = useState<ListResult<UsageRecord> | null>(null);
  const [filters, setFilters] = useState({ status: "", type: "" });
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchRecords = (params = filters) => {
    setLoading(true);
    getUsageRecords({
      page: 1,
      limit: 20,
      status: params.status || undefined,
    })
      .then(setRecords)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载使用记录失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    Promise.all([getProfile(), getItems({ limit: 100 }), getLocations()])
      .then(([profile, itemsResponse, locationsResponse]) => {
        setProfileId(profile.id);
        setItems(itemsResponse.items);
        setLocations(locationsResponse);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载基础数据失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      });
    fetchRecords(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setFormItems([DEFAULT_ITEM]);
  };

  const handleAddItem = () => {
    setFormItems((prev) => [...prev, { ...DEFAULT_ITEM }]);
  };

  const handleRemoveItem = (index: number) => {
    setFormItems((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== index)));
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();

    const itemsPayload = formItems
      .map((item) => ({
        itemId: item.itemId,
        locationId: item.locationId,
        quantity: item.quantity ? Number(item.quantity) : NaN,
        remarks: item.remarks || undefined,
      }))
      .filter((item) => item.itemId && item.locationId && Number.isFinite(item.quantity));

    if (itemsPayload.length === 0) {
      setError("请至少添加一条有效的使用明细");
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    createUsageRecord({
      usageDate: form.usageDate,
      type: form.type,
      remarks: form.remarks.trim() || undefined,
      createdById: profileId ?? undefined,
      items: itemsPayload,
    })
      .then(() => {
        resetForm();
        setStatusMessage("使用记录已创建，当前状态为草稿");
        fetchRecords(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "创建使用记录失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleConfirm = (record: UsageRecord) => {
    if (record.status !== "draft") return;
    if (!window.confirm(`确定要确认记录 ${record.id} 吗？确认后将扣减库存。`)) {
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    confirmUsageRecord(record.id, {
      confirmedById: profileId ?? undefined,
      remarks: "前端确认",
    })
      .then(() => {
        setStatusMessage("使用记录已确认");
        fetchRecords(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "确认失败，请稍后再试";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleDelete = (record: UsageRecord) => {
    if (record.status !== "draft") return;
    if (!window.confirm("确定要删除这条草稿吗？")) {
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    deleteUsageRecord(record.id)
      .then(() => {
        setStatusMessage("草稿已删除");
        fetchRecords(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "删除失败";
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
    fetchRecords(filters);
  };

  return (
    <main className="relative min-h-screen px-6 pb-12 pt-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(244,114,182,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-500/15 via-transparent to-indigo-500/10" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Usage</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">使用记录</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              记录家庭物品的使用、耗损或赠送情况，确认后自动扣减库存。
            </p>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2.2fr,3fr]">
          <form
            className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            onSubmit={handleCreate}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">新增使用记录</h2>
              <p className="mt-1 text-xs text-slate-300/70">
                草稿可修改，确认后自动扣减库存；若库存不足将提示错误。
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="usage-date">
                  使用日期
                </label>
                <input
                  id="usage-date"
                  type="date"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                  value={form.usageDate}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, usageDate: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="usage-type">
                  使用原因
                </label>
                <select
                  id="usage-type"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                  value={form.type}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, type: event.target.value }))
                  }
                >
                  <option value="daily">日常使用</option>
                  <option value="expired">过期丢弃</option>
                  <option value="broken">损坏报废</option>
                  <option value="gift">送人</option>
                  <option value="other">其他</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="usage-remarks">
                备注（可选）
              </label>
              <textarea
                id="usage-remarks"
                className="h-20 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                placeholder="可记录使用场景、活动等信息"
                value={form.remarks}
                onChange={(event) => setForm((state) => ({ ...state, remarks: event.target.value }))}
              />
            </div>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-white">使用明细</h3>
                <Button size="sm" type="button" variant="secondary" onClick={handleAddItem}>
                  新增一行
                </Button>
              </div>

              {formItems.map((item, index) => (
                <div key={index} className="space-y-3 rounded-2xl border border-white/10 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-300/70">明细 {index + 1}</p>
                    {formItems.length > 1 ? (
                      <Button
                        size="sm"
                        type="button"
                        variant="ghost"
                        onClick={() => handleRemoveItem(index)}
                      >
                        删除
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <select
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                      value={item.itemId}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, itemId: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">选择物品</option>
                      {items.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>

                    <select
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                      value={item.locationId}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, locationId: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">从哪个位置拿取</option>
                      {locations.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                      placeholder="使用数量"
                      type="number"
                      value={item.quantity}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, quantity: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                    <input
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                      placeholder="备注（可选）"
                      value={item.remarks}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, remarks: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            {error ? (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                {error}
              </p>
            ) : null}

            {statusMessage ? (
              <p className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 px-4 py-2 text-xs text-fuchsia-100">
                {statusMessage}
              </p>
            ) : null}

            <div className="flex gap-3">
              <Button className="flex-1" isLoading={isLoading} type="submit">
                保存草稿
              </Button>
              <Button className="flex-1" type="button" variant="ghost" onClick={resetForm}>
                清空
              </Button>
            </div>
          </form>

          <div className="space-y-6">
            <form
              className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
              onSubmit={handleFilterSubmit}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-end">
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="usage-filter-status">
                    状态
                  </label>
                  <select
                    id="usage-filter-status"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-400/40"
                    value={filters.status}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, status: event.target.value }))
                    }
                  >
                    <option value="">全部</option>
                    <option value="draft">草稿</option>
                    <option value="confirmed">已确认</option>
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
                  使用记录（{records?.total ?? 0}）
                </h2>
                {isLoading ? <span className="text-xs text-slate-300/70">操作中…</span> : null}
              </div>
              <div className="divide-y divide-white/5">
                {records && records.items.length > 0 ? (
                  records.items.map((record) => (
                    <div key={record.id} className="space-y-3 px-6 py-5">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="text-sm font-medium text-white">
                            {record.usageDate}{" "}
                            <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-xs uppercase tracking-wide text-slate-200/70">
                              {record.status === "draft" ? "草稿" : "已确认"}
                            </span>
                          </p>
                          <p className="text-xs text-slate-300/60">
                            {record.type === "daily"
                              ? "日常使用"
                              : record.type === "expired"
                                ? "过期丢弃"
                                : record.type === "broken"
                                  ? "损坏报废"
                                  : record.type === "gift"
                                    ? "送人"
                                    : "其他"}
                            {record.remarks ? ` · ${record.remarks}` : ""}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {record.status === "draft" ? (
                            <>
                              <Button size="sm" variant="secondary" onClick={() => handleConfirm(record)}>
                                确认扣减
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => handleDelete(record)}>
                                删除
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="min-w-full text-left text-xs text-slate-200/80">
                          <thead className="bg-white/5 text-[11px] uppercase tracking-wide text-slate-300/60">
                            <tr>
                              <th className="px-3 py-2">物品</th>
                              <th className="px-3 py-2">数量</th>
                              <th className="px-3 py-2">位置</th>
                              <th className="px-3 py-2">备注</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {record.items.map((item) => (
                              <tr key={item.id ?? `${record.id}-${item.itemId}`}>
                                <td className="px-3 py-2 text-white">{item.item?.name ?? "-"}</td>
                                <td className="px-3 py-2">
                                  {item.quantity} {item.item?.unit ?? ""}
                                </td>
                                <td className="px-3 py-2">{item.location?.name ?? "-"}</td>
                                <td className="px-3 py-2">
                                  {item.remarks ? (
                                    <span className="text-slate-300/80">{item.remarks}</span>
                                  ) : (
                                    "-"
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-6 py-12 text-center text-sm text-slate-300/70">
                    暂无使用记录，可在左侧创建草稿。
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

