const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000";

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: unknown;
  timestamp?: string;
};

const TOKEN_KEY = "hf-token";

export const authStorage = {
  getToken: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  setToken: (token: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(TOKEN_KEY, token);
    }
  },
  clear: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(TOKEN_KEY);
    }
  },
};

export const isUnauthorizedError = (error: unknown) => {
  const message =
    typeof error === "string"
      ? error
      : error instanceof Error && typeof error.message === "string"
        ? error.message
        : "";
  return message.toLowerCase().includes("unauthorized") || message.includes("401");
};

async function parseJsonSafe<T>(response: Response): Promise<ApiResponse<T> | null> {
  const contentLength = response.headers.get("content-length");
  if (response.status === 204 || contentLength === "0") {
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }

  return (await response.json()) as ApiResponse<T>;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = authStorage.getToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorBody = await parseJsonSafe<unknown>(response);
    const message = (errorBody && errorBody.message) || response.statusText;
    throw new Error(Array.isArray(message) ? message.join("; ") : (message as string));
  }

  const body = await parseJsonSafe<T>(response);
  if (!body) {
    return undefined as T;
  }

  if (!body.success) {
    throw new Error(
      typeof body.message === "string" ? body.message : "请求失败，请稍后重试",
    );
  }

  return body.data;
}

function buildQuery(params?: Record<string, unknown>): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      value.forEach((entry) => searchParams.append(key, String(entry)));
    } else {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

type ListPayload<T> =
  | T[]
  | {
      items: T[];
      total?: number;
      page?: number;
      limit?: number;
      meta?: {
        total: number;
        page: number;
        limit: number;
      };
    };

export type ListResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

function toListResult<T>(payload: ListPayload<T>): ListResult<T> {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      total: payload.length,
      page: 1,
      limit: payload.length || 10,
    };
  }

  const meta =
    payload.meta ??
    ("total" in payload || "page" in payload || "limit" in payload
      ? {
          total: payload.total ?? payload.items.length,
          page: payload.page ?? 1,
          limit: (payload.limit ?? payload.items.length) || 10,
        }
      : undefined);

  return {
    items: payload.items,
    total: meta?.total ?? payload.items.length,
    page: meta?.page ?? 1,
    limit: (meta?.limit ?? payload.items.length) || 10,
  };
}

export type AuthPayload = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    status: string;
    avatarUrl: string | null;
  };
};

export function login(email: string, password: string) {
  return apiFetch<AuthPayload>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }).then((data) => {
    authStorage.setToken(data.accessToken);
    return data.user;
  });
}

export type RegisterPayload = {
  id: string;
  email: string;
  name: string;
  status: string;
  avatarUrl: string | null;
};

export function register(payload: {
  email: string;
  password: string;
  name: string;
}) {
  return apiFetch<RegisterPayload>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type Profile = {
  id: string;
  email: string;
  name: string;
  status: string;
  avatarUrl: string | null;
  createdAt: string;
};

export function getProfile() {
  return apiFetch<Profile>("/auth/me");
}

export async function logout() {
  authStorage.clear();
}

export async function getDashboardSnapshot() {
  return apiFetch<{
    totalItems: number;
    lowStockCount: number;
    confirmedPurchases: number;
    recentUsage: number;
  }>("/dashboard/snapshot").catch(() => ({
    totalItems: 0,
    lowStockCount: 0,
    confirmedPurchases: 0,
    recentUsage: 0,
  }));
}

export type Category = {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
  children?: Category[];
};

export function getCategories() {
  return apiFetch<Category[]>("/categories");
}

export function createCategory(payload: { name: string; parentId?: string | null; sortOrder?: number }) {
  return apiFetch<Category>("/categories", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      parentId: payload.parentId ?? null,
    }),
  });
}

export function updateCategory(id: string, payload: Partial<Omit<Category, "id" | "children">>) {
  return apiFetch<Category>(`/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteCategory(id: string) {
  return apiFetch<void>(`/categories/${id}`, {
    method: "DELETE",
  });
}

export type Location = {
  id: string;
  name: string;
  description?: string | null;
  parentId: string | null;
  createdAt?: string;
  updatedAt?: string;
  children?: Location[];
};

export function getLocations() {
  return apiFetch<Location[]>("/locations");
}

export function createLocation(payload: { name: string; description?: string; parentId?: string | null }) {
  return apiFetch<Location>("/locations", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      parentId: payload.parentId ?? null,
    }),
  });
}

export function updateLocation(id: string, payload: Partial<Omit<Location, "id" | "children">>) {
  return apiFetch<Location>(`/locations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteLocation(id: string) {
  return apiFetch<void>(`/locations/${id}`, {
    method: "DELETE",
  });
}

export type Item = {
  id: string;
  name: string;
  code?: string | null;
  categoryId: string;
  category?: Category | null;
  brand?: string | null;
  specification?: string | null;
  unit: string;
  defaultLocationId?: string | null;
  defaultLocation?: Location | null;
  shelfLifeDays?: number | null;
  remarks?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export function getItems(params?: {
  page?: number;
  limit?: number;
  categoryId?: string;
  locationId?: string;
  keyword?: string;
}) {
  return apiFetch<ListPayload<Item>>(`/items${buildQuery(params)}`).then(toListResult);
}

export function createItem(payload: {
  name: string;
  categoryId: string;
  unit: string;
  brand?: string;
  specification?: string;
  defaultLocationId?: string | null;
  shelfLifeDays?: number | null;
  remarks?: string;
}) {
  return apiFetch<Item>("/items", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      defaultLocationId: payload.defaultLocationId ?? null,
    }),
  });
}

export function updateItem(id: string, payload: Partial<Omit<Item, "id" | "category" | "defaultLocation">>) {
  return apiFetch<Item>(`/items/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteItem(id: string) {
  return apiFetch<void>(`/items/${id}`, {
    method: "DELETE",
  });
}

export type StockRecord = {
  id: string;
  itemId: string;
  item: Item;
  locationId: string;
  location: Location;
  quantity: number;
  minQuantity?: number | null;
  latestPurchasePrice?: number | null;
  latestPurchaseDate?: string | null;
  expiryDate?: string | null;
  remarks?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export function getStock(params?: { itemId?: string; locationId?: string; lowStockOnly?: boolean }) {
  return apiFetch<ListPayload<StockRecord>>(`/stock${buildQuery(params)}`).then(toListResult);
}

export function createStock(payload: {
  itemId: string;
  locationId: string;
  quantity: number;
  minQuantity?: number;
  latestPurchasePrice?: number;
  latestPurchaseDate?: string;
  expiryDate?: string;
  memo?: string;
}) {
  return apiFetch<StockRecord>("/stock", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateStock(id: string, payload: Partial<Omit<StockRecord, "id" | "item" | "location">>) {
  return apiFetch<StockRecord>(`/stock/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteStock(id: string) {
  return apiFetch<void>(`/stock/${id}`, {
    method: "DELETE",
  });
}

export type StockAdjustment = {
  id: string;
  type: string;
  delta: number;
  reason?: string;
  remarks?: string | null;
  createdAt: string;
  createdById?: string | null;
};

export function createStockAdjustment(
  stockId: string,
  payload: { type: string; delta: number; reason?: string; remarks?: string; createdById?: string },
) {
  return apiFetch<StockAdjustment>(`/stock/${stockId}/adjustments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getStockAdjustments(stockId: string) {
  return apiFetch<StockAdjustment[]>(`/stock/${stockId}/adjustments`);
}

export type PurchaseRecordItem = {
  id: string;
  itemId: string;
  item?: Item;
  locationId: string;
  location?: Location;
  quantity: number;
  unitPrice?: number | null;
  totalPrice?: number | null;
  purchaseDate?: string | null;
  expiryDate?: string | null;
  remarks?: string | null;
};

export type PurchaseRecord = {
  id: string;
  code: string;
  purchaseDate: string;
  storeName?: string | null;
  storeType?: string | null;
  totalAmount?: number | null;
  status: "draft" | "confirmed" | string;
  remarks?: string | null;
  items: PurchaseRecordItem[];
  createdAt?: string;
  updatedAt?: string;
  createdById?: string;
  confirmedById?: string | null;
};

export function getPurchaseRecords(params?: { page?: number; limit?: number; status?: string }) {
  return apiFetch<ListPayload<PurchaseRecord>>(
    `/purchase-records${buildQuery(params)}`,
  ).then(toListResult);
}

export function createPurchaseRecord(payload: {
  code: string;
  purchaseDate: string;
  storeName?: string;
  storeType?: string;
  remarks?: string;
  createdById?: string;
  items: Array<{
    itemId: string;
    locationId: string;
    quantity: number;
    unitPrice?: number;
    expiryDate?: string;
    remarks?: string;
  }>;
}) {
  return apiFetch<PurchaseRecord>("/purchase-records", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updatePurchaseRecord(
  id: string,
  payload: Partial<
    Omit<PurchaseRecord, "id" | "items"> & {
      items?: Array<{
        itemId: string;
        locationId: string;
        quantity: number;
        unitPrice?: number;
        expiryDate?: string;
        remarks?: string;
      }>;
    }
  >,
) {
  return apiFetch<PurchaseRecord>(`/purchase-records/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deletePurchaseRecord(id: string) {
  return apiFetch<void>(`/purchase-records/${id}`, {
    method: "DELETE",
  });
}

export function confirmPurchaseRecord(
  id: string,
  payload: {
    confirmedById?: string;
    remarks?: string;
  },
) {
  return apiFetch<void>(`/purchase-records/${id}/confirm`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type UsageRecordItem = {
  id: string;
  itemId: string;
  item?: Item;
  locationId: string;
  location?: Location;
  quantity: number;
  remarks?: string | null;
};

export type UsageRecord = {
  id: string;
  usageDate: string;
  type: string;
  status: "draft" | "confirmed" | string;
  remarks?: string | null;
  items: UsageRecordItem[];
  createdAt?: string;
  updatedAt?: string;
};

export function getUsageRecords(params?: { page?: number; limit?: number; status?: string }) {
  return apiFetch<ListPayload<UsageRecord>>(`/usage-records${buildQuery(params)}`).then(
    toListResult,
  );
}

export function createUsageRecord(payload: {
  usageDate: string;
  type: string;
  remarks?: string;
  createdById?: string;
  items: Array<{
    itemId: string;
    locationId: string;
    quantity: number;
    remarks?: string;
  }>;
}) {
  return apiFetch<UsageRecord>("/usage-records", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUsageRecord(
  id: string,
  payload: Partial<
    Omit<UsageRecord, "id" | "items"> & {
      createdById?: string;
      items?: Array<{
        itemId: string;
        locationId: string;
        quantity: number;
        remarks?: string;
      }>;
    }
  >,
) {
  return apiFetch<UsageRecord>(`/usage-records/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteUsageRecord(id: string) {
  return apiFetch<void>(`/usage-records/${id}`, {
    method: "DELETE",
  });
}

export function confirmUsageRecord(
  id: string,
  payload: {
    confirmedById?: string;
    remarks?: string;
  } = {},
) {
  return apiFetch<void>(`/usage-records/${id}/confirm`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
