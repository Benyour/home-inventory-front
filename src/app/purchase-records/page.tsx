"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  confirmPurchaseRecord,
  createPurchaseRecord,
  deletePurchaseRecord,
  getItems,
  getLocations,
  getProfile,
  getPurchaseRecords,
  isUnauthorizedError,
  logout,
  type Item,
  type ListResult,
  type Location,
  type PurchaseRecord,
} from "@/lib/api";

type PurchaseFormState = {
  code: string;
  purchaseDate: string;
  storeName: string;
  storeType: string;
  remarks: string;
};

type PurchaseItemFormState = {
  itemId: string;
  locationId: string;
  quantity: string;
  unitPrice: string;
  expiryDate: string;
  remarks: string;
};

const DEFAULT_FORM: PurchaseFormState = {
  code: "",
  purchaseDate: new Date().toISOString().slice(0, 10),
  storeName: "",
  storeType: "offline",
  remarks: "",
};

const DEFAULT_ITEM: PurchaseItemFormState = {
  itemId: "",
  locationId: "",
  quantity: "",
  unitPrice: "",
  expiryDate: "",
  remarks: "",
};

export default function PurchaseRecordsPage() {
  const router = useRouter();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [form, setForm] = useState<PurchaseFormState>(DEFAULT_FORM);
  const [formItems, setFormItems] = useState<PurchaseItemFormState[]>([DEFAULT_ITEM]);
  const [records, setRecords] = useState<ListResult<PurchaseRecord> | null>(null);
  const [filters, setFilters] = useState({ status: "", storeType: "" });
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchRecords = (params = filters) => {
    setLoading(true);
    getPurchaseRecords({
      page: 1,
      limit: 20,
      status: params.status || undefined,
    })
      .then(setRecords)
      .catch(async (err) => {
        const message = (err as Error).message ?? "加载采购记录失败";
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
    setError(null);
    setStatusMessage(null);

    if (!form.code.trim()) {
      setError("请输入采购单号，可参考“PO-20250101-001”");
      return;
    }

    const normalizedItems: Array<{
      index: number;
      itemId: string;
      locationId: string;
      quantityValue: number;
      unitPrice?: number;
      expiryDate?: string;
      remarks?: string;
      hasItem: boolean;
      hasLocation: boolean;
      hasQuantityInput: boolean;
      isQuantityValid: boolean;
    }> = [];

    for (let index = 0; index < formItems.length; index += 1) {
      const item = formItems[index];
      const quantityRaw = `${item.quantity ?? ""}`.trim();
      const unitPriceRaw = `${item.unitPrice ?? ""}`.trim();
      const expiryDate = item.expiryDate ? item.expiryDate : undefined;
      const remarks = item.remarks.trim() ? item.remarks.trim() : undefined;

      const quantityValue = quantityRaw === "" ? NaN : Number(quantityRaw);
      if (quantityRaw !== "" && Number.isNaN(quantityValue)) {
        setError(`第 ${index + 1} 条明细的数量格式不正确，请输入数字。`);
        return;
      }

      const unitPriceValue =
        unitPriceRaw === "" ? undefined : Number(unitPriceRaw);
      if (unitPriceRaw !== "" && Number.isNaN(unitPriceValue)) {
        setError(`第 ${index + 1} 条明细的单价格式不正确，请输入数字。`);
        return;
      }

      normalizedItems.push({
        index,
        itemId: item.itemId,
        locationId: item.locationId,
        quantityValue,
        unitPrice: unitPriceValue,
        expiryDate,
        remarks,
        hasItem: Boolean(item.itemId),
        hasLocation: Boolean(item.locationId),
        hasQuantityInput: quantityRaw !== "",
        isQuantityValid:
          quantityRaw !== "" && Number.isFinite(quantityValue) && quantityValue > 0,
      });
    }

    const validItems = normalizedItems.filter(
      (entry) => entry.hasItem && entry.hasLocation && entry.isQuantityValid,
    );

    if (validItems.length === 0) {
      const firstFilled = normalizedItems.find(
        (entry) =>
          entry.hasItem ||
          entry.hasLocation ||
          entry.hasQuantityInput ||
          entry.remarks ||
          typeof entry.unitPrice === "number" ||
          entry.expiryDate,
      );

      if (firstFilled) {
        setError(
          `第 ${firstFilled.index + 1} 条明细信息不完整，请选择物品、位置，并填写大于 0 的数量。`,
        );
      } else {
        setError("请至少添加一条采购明细，并填写物品、位置和数量。");
      }
      return;
    }

    const itemsPayload = validItems.map((entry) => ({
      itemId: entry.itemId,
      locationId: entry.locationId,
      quantity: entry.quantityValue,
      unitPrice: entry.unitPrice,
      expiryDate: entry.expiryDate,
      remarks: entry.remarks,
    }));

    setLoading(true);

    createPurchaseRecord({
      code: form.code.trim(),
      purchaseDate: form.purchaseDate,
      storeName: form.storeName.trim() || undefined,
      storeType: form.storeType || undefined,
      remarks: form.remarks.trim() || undefined,
      createdById: profileId ?? undefined,
      items: itemsPayload,
    })
      .then(() => {
        resetForm();
        setStatusMessage("采购记录已创建，当前状态为草稿");
        fetchRecords(filters);
      })
      .catch(async (err) => {
        const message = (err as Error).message ?? "创建采购记录失败";
        setError(message);
        if (isUnauthorizedError(err)) {
          await logout();
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  };

  const handleConfirm = (record: PurchaseRecord) => {
    if (record.status !== "draft") return;
    if (!window.confirm(`确定要确认采购单 ${record.code} 吗？确认后将更新库存。`)) {
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    confirmPurchaseRecord(record.id, {
      confirmedById: profileId ?? undefined,
      remarks: "前端确认",
    })
      .then(() => {
        setStatusMessage(`采购单 ${record.code} 已确认`);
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

  const handleDelete = (record: PurchaseRecord) => {
    if (record.status !== "draft") return;
    if (!window.confirm(`确定要删除草稿 ${record.code} 吗？`)) {
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    deletePurchaseRecord(record.id)
      .then(() => {
        setStatusMessage(`采购单 ${record.code} 已删除`);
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
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,146,60,0.25),transparent_45%)]" />
      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/15 via-transparent to-rose-500/10" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-slate-300/70">Purchase</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">采购记录</h1>
            <p className="mt-2 text-sm text-slate-300/80">
              记录家中的采购明细，确认后自动更新库存，保留购物历史。
            </p>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[2.2fr,3fr]">
          <form
            className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl"
            onSubmit={handleCreate}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">新增采购记录</h2>
              <p className="mt-1 text-xs text-slate-300/70">
                草稿状态可反复修改，确认后自动增加库存并生成调整记录。
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="purchase-code">
                  采购编号
                </label>
                <input
                  id="purchase-code"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  placeholder="例如：PO-20250101-001"
                  value={form.code}
                  onChange={(event) => setForm((state) => ({ ...state, code: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="purchase-date">
                  采购日期
                </label>
                <input
                  id="purchase-date"
                  type="date"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  value={form.purchaseDate}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, purchaseDate: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="purchase-store">
                  商店名称（可选）
                </label>
                <input
                  id="purchase-store"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  placeholder="如：永辉超市、京东"
                  value={form.storeName}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, storeName: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-200" htmlFor="purchase-store-type">
                  商店类型
                </label>
                <select
                  id="purchase-store-type"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  value={form.storeType}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, storeType: event.target.value }))
                  }
                >
                  <option value="offline">实体店</option>
                  <option value="online">网店</option>
                  <option value="">未指定</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="purchase-remarks">
                备注（可选）
              </label>
              <textarea
                id="purchase-remarks"
                className="h-20 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                placeholder="可记录购物原因、活动信息等"
                value={form.remarks}
                onChange={(event) => setForm((state) => ({ ...state, remarks: event.target.value }))}
              />
            </div>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-white">采购明细</h3>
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
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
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
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      value={item.locationId}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, locationId: event.target.value } : entry,
                          ),
                        )
                      }
                    >
                      <option value="">存放位置</option>
                      {locations.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      placeholder="数量"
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
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      placeholder="单价（可选）"
                      type="number"
                      value={item.unitPrice}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, unitPrice: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      placeholder="过期日期（可选）"
                      type="date"
                      value={item.expiryDate}
                      onChange={(event) =>
                        setFormItems((prev) =>
                          prev.map((entry, idx) =>
                            idx === index ? { ...entry, expiryDate: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                    <input
                      className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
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
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-100">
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
                  <label className="text-xs text-slate-300/70" htmlFor="filter-status">
                    状态
                  </label>
                  <select
                    id="filter-status"
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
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
                  采购记录（{records?.total ?? 0}）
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
                            {record.code}{" "}
                            <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-xs uppercase tracking-wide text-slate-200/70">
                              {record.status === "draft" ? "草稿" : "已确认"}
                            </span>
                          </p>
                          <p className="text-xs text-slate-300/60">
                            {record.purchaseDate} · {record.storeName ?? "未填写商店"}{" "}
                            {typeof record.totalAmount === "number"
                              ? `· 合计 ¥${record.totalAmount.toFixed(2)}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {record.status === "draft" ? (
                            <>
                              <Button size="sm" variant="secondary" onClick={() => handleConfirm(record)}>
                                确认入库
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
                              <th className="px-3 py-2">单价</th>
                              <th className="px-3 py-2">金额</th>
                              <th className="px-3 py-2">位置</th>
                              <th className="px-3 py-2">过期</th>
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
                                <td className="px-3 py-2">
                                  {typeof item.unitPrice === "number"
                                    ? `¥${item.unitPrice.toFixed(2)}`
                                    : "-"}
                                </td>
                                <td className="px-3 py-2">
                                  {typeof item.totalPrice === "number"
                                    ? `¥${item.totalPrice.toFixed(2)}`
                                    : item.unitPrice
                                      ? `¥${(item.unitPrice * item.quantity).toFixed(2)}`
                                      : "-"}
                                </td>
                                <td className="px-3 py-2">{item.location?.name ?? "-"}</td>
                                <td className="px-3 py-2">{item.expiryDate ?? "-"}</td>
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
                    暂无采购记录，可在左侧创建草稿。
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

