"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  createStock,
  createStockAdjustment,
  getItems,
  getLocations,
  getStock,
  isUnauthorizedError,
  logout,
  type Item,
  type ListResult,
  type Location,
  type StockRecord,
} from "@/lib/api";

type StockFormState = {
  itemId: string;
  locationId: string;
  quantity: string;
  minQuantity: string;
  latestPurchasePrice: string;
  latestPurchaseDate: string;
  expiryDate: string;
  memo: string;
};

type AdjustmentFormState = {
  type: string;
  delta: string;
  reason: string;
  remarks: string;
};

const DEFAULT_STOCK_FORM: StockFormState = {
  itemId: "",
  locationId: "",
  quantity: "",
  minQuantity: "",
  latestPurchasePrice: "",
  latestPurchaseDate: "",
  expiryDate: "",
  memo: "",
};

const DEFAULT_ADJUST_FORM: AdjustmentFormState = {
  type: "manual",
  delta: "",
  reason: "",
  remarks: "",
};

export default function StockPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [stockResult, setStockResult] = useState<ListResult<StockRecord> | null>(null);
  const [filters, setFilters] = useState({ itemId: "", locationId: "", lowStockOnly: false });
  const [form, setForm] = useState<StockFormState>(DEFAULT_STOCK_FORM);
  const [adjustTarget, setAdjustTarget] = useState<StockRecord | null>(null);
  const [adjustForm, setAdjustForm] = useState<AdjustmentFormState>(DEFAULT_ADJUST_FORM);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchStock = (params = filters) => {
    setLoading(true);
    getStock({
      itemId: params.itemId || undefined,
      locationId: params.locationId || undefined,
      lowStockOnly: params.lowStockOnly || undefined,
    })
      .then(setStockResult)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载库存失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    Promise.all([getItems({ limit: 100 }), getLocations()])
      .then(([itemsResponse, locationsResponse]) => {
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

    fetchStock(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setForm(DEFAULT_STOCK_FORM);
  };

  const resetAdjustment = () => {
    setAdjustForm(DEFAULT_ADJUST_FORM);
    setAdjustTarget(null);
  };

  const handleCreateStock = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.itemId || !form.locationId || !form.quantity) {
      setError("请完整填写物品、位置和数量");
      return;
    }

    const payload = {
      itemId: form.itemId,
      locationId: form.locationId,
      quantity: Number(form.quantity),
      minQuantity: form.minQuantity ? Number(form.minQuantity) : undefined,
      latestPurchasePrice: form.latestPurchasePrice ? Number(form.latestPurchasePrice) : undefined,
      latestPurchaseDate: form.latestPurchaseDate || undefined,
      expiryDate: form.expiryDate || undefined,
      memo: form.memo || undefined,
    };

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    createStock(payload)
      .then(() => {
        resetForm();
        setStatusMessage("库存已创建");
        fetchStock(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "创建库存失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleAdjust = (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjustTarget) return;
    if (!adjustForm.delta) {
      setError("请填写调整数量，正数为增加，负数为减少");
      return;
    }

    const payload = {
      type: adjustForm.type || "manual",
      delta: Number(adjustForm.delta),
      reason: adjustForm.reason || undefined,
      remarks: adjustForm.remarks || undefined,
    };

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    createStockAdjustment(adjustTarget.id, payload)
      .then(() => {
        resetAdjustment();
        setStatusMessage("调整已记录");
        fetchStock(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "调整失败";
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
    fetchStock(filters);
  };

  return (
    <main className="relative min-h-screen px-6 pb-12 pt-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(52,211,153,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/15 via-transparent to-cyan-500/10" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Stock</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">库存看板</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              查看家中各物品的实时库存，快速处理低库存或过期风险。
            </p>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2fr,3fr]">
          <div className="space-y-6">
            <form
              className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
              onSubmit={handleCreateStock}
            >
              <div>
                <h2 className="text-lg font-semibold text-white">创建/补录库存</h2>
                <p className="mt-1 text-xs text-slate-300/70">
                  使用于初始录入或手动添加库存，确认后系统将记录当前数量。
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="stock-item">
                  物品
                </label>
                <select
                  id="stock-item"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  value={form.itemId}
                  onChange={(event) => setForm((state) => ({ ...state, itemId: event.target.value }))}
                >
                  <option value="">请选择物品</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="stock-location">
                  存放位置
                </label>
                <select
                  id="stock-location"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  value={form.locationId}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, locationId: event.target.value }))
                  }
                >
                  <option value="">请选择位置</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="stock-quantity">
                    当前数量
                  </label>
                  <input
                    id="stock-quantity"
                    type="number"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    placeholder="输入当前库存数量"
                    value={form.quantity}
                    onChange={(event) =>
                      setForm((state) => ({ ...state, quantity: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="stock-min">
                    提醒阈值（可选）
                  </label>
                  <input
                    id="stock-min"
                    type="number"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    placeholder="低于该数量提醒补货"
                    value={form.minQuantity}
                    onChange={(event) =>
                      setForm((state) => ({ ...state, minQuantity: event.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="stock-price">
                    最近购买单价（可选）
                  </label>
                  <input
                    id="stock-price"
                    type="number"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    placeholder="例如：12.50"
                    value={form.latestPurchasePrice}
                    onChange={(event) =>
                      setForm((state) => ({ ...state, latestPurchasePrice: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="stock-purchase-date">
                    最近购买日期（可选）
                  </label>
                  <input
                    id="stock-purchase-date"
                    type="date"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    value={form.latestPurchaseDate}
                    onChange={(event) =>
                      setForm((state) => ({ ...state, latestPurchaseDate: event.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="stock-expiry">
                  过期日期（可选）
                </label>
                <input
                  id="stock-expiry"
                  type="date"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  value={form.expiryDate}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, expiryDate: event.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="stock-memo">
                  备注（可选）
                </label>
                <textarea
                  id="stock-memo"
                  className="h-20 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  placeholder="例如：初始录入、盘点调整等原因"
                  value={form.memo}
                  onChange={(event) => setForm((state) => ({ ...state, memo: event.target.value }))}
                />
              </div>

              {error ? (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                  {error}
                </p>
              ) : null}

              {statusMessage ? (
                <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-100">
                  {statusMessage}
                </p>
              ) : null}

              <div className="flex gap-3">
                <Button className="flex-1" isLoading={isLoading} type="submit">
                  保存库存
                </Button>
                <Button className="flex-1" type="button" variant="ghost" onClick={resetForm}>
                  清空
                </Button>
              </div>
            </form>

            {adjustTarget ? (
              <form
                className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
                onSubmit={handleAdjust}
              >
                <div>
                  <h2 className="text-lg font-semibold text-white">数量调整：{adjustTarget.item.name}</h2>
                  <p className="mt-1 text-xs text-slate-300/70">
                    当前库存 {adjustTarget.quantity}（{adjustTarget.item.unit}），记录实盘或消耗差异。
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm text-slate-200" htmlFor="adjust-delta">
                      调整数量
                    </label>
                    <input
                      id="adjust-delta"
                      type="number"
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      placeholder="正数表示增加，负数表示减少"
                      value={adjustForm.delta}
                      onChange={(event) =>
                        setAdjustForm((state) => ({ ...state, delta: event.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-200" htmlFor="adjust-type">
                      调整类型
                    </label>
                    <select
                      id="adjust-type"
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={adjustForm.type}
                      onChange={(event) =>
                        setAdjustForm((state) => ({ ...state, type: event.target.value }))
                      }
                    >
                      <option value="manual">手动调整</option>
                      <option value="inventory">盘点差异</option>
                      <option value="loss">损耗报废</option>
                      <option value="usage">日常使用</option>
                      <option value="other">其他</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="adjust-reason">
                    调整原因（可选）
                  </label>
                  <input
                    id="adjust-reason"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    placeholder="记录调整原因，便于追溯"
                    value={adjustForm.reason}
                    onChange={(event) =>
                      setAdjustForm((state) => ({ ...state, reason: event.target.value }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="adjust-remarks">
                    备注（可选）
                  </label>
                  <textarea
                    id="adjust-remarks"
                    className="h-20 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    placeholder="补充说明，如操作人、具体情境等"
                    value={adjustForm.remarks}
                    onChange={(event) =>
                      setAdjustForm((state) => ({ ...state, remarks: event.target.value }))
                    }
                  />
                </div>

                <div className="flex gap-3">
                  <Button className="flex-1" isLoading={isLoading} type="submit">
                    提交调整
                  </Button>
                  <Button
                    className="flex-1"
                    type="button"
                    variant="ghost"
                    onClick={resetAdjustment}
                  >
                    取消
                  </Button>
                </div>
              </form>
            ) : null}
          </div>

          <div className="space-y-6">
            <form
              className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
              onSubmit={handleFilterSubmit}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-end">
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="filter-item">
                    物品
                  </label>
                  <select
                    id="filter-item"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    value={filters.itemId}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, itemId: event.target.value }))
                    }
                  >
                    <option value="">全部物品</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-xs text-slate-300/70" htmlFor="filter-location">
                    存放位置
                  </label>
                  <select
                    id="filter-location"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                    value={filters.locationId}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, locationId: event.target.value }))
                    }
                  >
                    <option value="">全部位置</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  <input
                    id="filter-low"
                    type="checkbox"
                    checked={filters.lowStockOnly}
                    onChange={(event) =>
                      setFilters((state) => ({ ...state, lowStockOnly: event.target.checked }))
                    }
                  />
                  <label className="text-xs text-slate-300/70" htmlFor="filter-low">
                    仅看低库存
                  </label>
                </div>
                <Button className="md:w-32" type="submit" variant="secondary">
                  筛选
                </Button>
              </div>
            </form>

            <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-6 py-4">
                <h2 className="text-lg font-semibold text-white">
                  库存列表（{stockResult?.total ?? 0}）
                </h2>
                {isLoading ? <span className="text-xs text-slate-300/70">加载中…</span> : null}
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm text-slate-200/90">
                  <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-300/70">
                    <tr>
                      <th className="px-6 py-3">物品</th>
                      <th className="px-6 py-3">位置</th>
                      <th className="px-6 py-3">数量</th>
                      <th className="px-6 py-3">提醒阈值</th>
                      <th className="px-6 py-3">最近购买</th>
                      <th className="px-6 py-3">过期日期</th>
                      <th className="px-6 py-3">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {stockResult && stockResult.items.length > 0 ? (
                      stockResult.items.map((record) => {
                        const isLow =
                          typeof record.minQuantity === "number" &&
                          record.minQuantity >= 0 &&
                          record.quantity <= record.minQuantity;
                        return (
                          <tr key={record.id} className={isLow ? "bg-red-500/10" : "hover:bg-white/5"}>
                            <td className="px-6 py-4 text-white">
                              <div className="flex flex-col">
                                <span>{record.item.name}</span>
                                <span className="text-xs text-slate-300/70">
                                  {record.item.brand
                                    ? `${record.item.brand} ${record.item.specification ?? ""}`.trim()
                                    : record.item.specification ?? "-"}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">{record.location.name}</td>
                            <td className="px-6 py-4">
                              {record.quantity} {record.item.unit}
                            </td>
                            <td className="px-6 py-4">
                              {typeof record.minQuantity === "number"
                                ? `${record.minQuantity} ${record.item.unit}`
                                : "-"}
                            </td>
                            <td className="px-6 py-4">
                              {record.latestPurchaseDate
                                ? record.latestPurchaseDate
                                : record.latestPurchasePrice
                                  ? `¥${record.latestPurchasePrice}`
                                  : "-"}
                            </td>
                            <td className="px-6 py-4">
                              {record.expiryDate ? (
                                <span className="text-amber-200">{record.expiryDate}</span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setAdjustTarget(record);
                                    setAdjustForm(DEFAULT_ADJUST_FORM);
                                  }}
                                >
                                  调整
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="px-6 py-12 text-center text-sm text-slate-300/70" colSpan={7}>
                          暂无库存记录，可在左侧补录。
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

