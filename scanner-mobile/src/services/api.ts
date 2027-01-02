import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Booking } from "../types/booking";
import { authStorage } from "./authStorage";
import { fetchJsonWithTimeout } from "./http";

export type { Booking } from "../types/booking";

const ORDER_HISTORY_STORAGE_KEY = "@digital_dental_designers_order_history";
const DEFAULT_RENDER_API_URL =
  "https://threeddigitaldentaldesigners.onrender.com/api";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function isLocalApiHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".lan") ||
    host.endsWith(".internal") ||
    host.includes(":")
  ) {
    return true;
  }

  const octets = host.split(".").map(Number);
  if (
    octets.length !== 4 ||
    octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
  ) {
    return false;
  }

  const [first, second] = octets;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

function getApiBaseUrl() {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const apiUrl = configuredUrl || DEFAULT_RENDER_API_URL;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    throw new ApiRequestError(
      "EXPO_PUBLIC_API_URL must be a valid absolute URL.",
      0,
    );
  }

  if (
    !parsedUrl.hostname ||
    parsedUrl.search ||
    parsedUrl.hash ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new ApiRequestError(
      "EXPO_PUBLIC_API_URL must be a base URL without credentials, query, or fragment.",
      0,
    );
  }

  if (
    !__DEV__ &&
    (parsedUrl.protocol !== "https:" || isLocalApiHost(parsedUrl.hostname))
  ) {
    throw new ApiRequestError(
      "Release builds require EXPO_PUBLIC_API_URL to use a public HTTPS host.",
      0,
    );
  }

  return apiUrl.replace(/\/+$/, "");
}

export const API_BASE_URL = getApiBaseUrl();

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchJsonWithTimeout(`${getApiBaseUrl()}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiRequestError(
      response.ok
        ? "The server returned an invalid response."
        : `Request failed with status ${response.status}.`,
      response.status,
    );
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Something went wrong";
    throw new ApiRequestError(message, response.status);
  }

  return data as T;
}

async function getAuthorizationHeaders(resource = "bookings") {
  const token = (await authStorage.getToken())?.trim();
  if (!token) {
    throw new ApiRequestError(
      `Please sign in again to access your ${resource}.`,
      401,
    );
  }

  return { Authorization: `Bearer ${token}` };
}

export interface OrderProductionStage {
  assignedTo?: string;
  assignedAt?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface OrderProductionActivity {
  stage?: string;
  action?: string;
  user?: string;
  note?: string;
  createdAt?: string;
}

export interface OrderProduction {
  currentStage?: string;
  designer?: OrderProductionStage;
  printing?: OrderProductionStage;
  metalist?: OrderProductionStage;
  ceramist?: OrderProductionStage;
  qc?: OrderProductionStage;
  dispatch?: OrderProductionStage;
  delivery?: {
    deliveredAt?: string;
  };
  activity?: OrderProductionActivity[];
}

export interface OrderRecord {
  _id?: string;
  orderId?: string;
  name?: string;
  phone?: string;
  patientName?: string;
  patientAge?: number;
  clinic?: string;
  branch?: string;
  clinicEmail?: string;
  clinicWhatsapp?: string;
  product?: string;
  shade?: string;
  selectedTeeth?: number[];
  notes?: string;
  status?: string;
  deliveryDate?: string;
  deliveredAt?: string;
  amount?: number;
  quantity?: number;
  paymentMode?: "prepaid" | "postpaid";
  paymentStatus?: "pending" | "paid" | "failed" | "refunded";
  products?: {
    name: string;
    price: number;
    quantity: number;
    warranty?: string;
  }[];
  metalTrial?: boolean;
  bisqueTrial?: boolean;
  estimatedDelivery?: string;
  createdAt?: string;
  updatedAt?: string;
  production?: OrderProduction;
}

export interface CreateOrderPayload {
  name: string;
  phone: string;
  patientName: string;
  patientAge: number;
  clinic: string;
  clinicEmail?: string;
  clinicWhatsapp?: string;
  product: string;
  shade?: string;
  selectedTeeth: number[];
  notes?: string;
  amount: number;
  quantity: number;
  products: {
    name: string;
    price: number;
    quantity: number;
    warranty?: string;
  }[];
  metalTrial: boolean;
  bisqueTrial: boolean;
  estimatedDelivery: string;
  paymentMode: "prepaid" | "postpaid";
  paymentStatus: "pending";
}

interface OrderResponse {
  success: boolean;
  order?: OrderRecord;
}

interface OrdersListResponse {
  success: boolean;
  orders?: OrderRecord[];
}

interface CreateOrderResponse {
  success: boolean;
  message?: string;
  order?: OrderRecord;
}

function isOrderRecord(value: unknown): value is OrderRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as { orderId?: unknown; _id?: unknown };
  return typeof record.orderId === "string" || typeof record._id === "string";
}

async function readLocalOrderHistory(): Promise<OrderRecord[]> {
  const serialized = await AsyncStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
  if (!serialized) return [];

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    return [];
  }

  if (!Array.isArray(value) || !value.every(isOrderRecord)) {
    return [];
  }

  return value;
}

async function writeLocalOrderHistory(orders: OrderRecord[]): Promise<void> {
  await AsyncStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(orders));
}

export const ordersApi = {
  getOrders: async (): Promise<OrderRecord[]> => {
    const response = await request<OrdersListResponse>("/orders/my-orders", {
      headers: await getAuthorizationHeaders("orders"),
    });

    if (!response.success || !Array.isArray(response.orders)) {
      throw new Error("Could not load your orders.");
    }

    await writeLocalOrderHistory(response.orders);
    return response.orders;
  },
  getSavedOrderById: async (id: string): Promise<OrderRecord | null> => {
    const savedOrders = await readLocalOrderHistory();
    return (
      savedOrders.find(
        (order) => order.orderId === id || order._id === id,
      ) || null
    );
  },
  getOrderById: async (id: string): Promise<OrderRecord> => {
    const savedOrders = await readLocalOrderHistory();
    const savedOrder = savedOrders.find(
      (order) => order.orderId === id || order._id === id,
    );
    if (savedOrder) return savedOrder;

    const myOrders = await ordersApi.getOrders();
    const foundOrder = myOrders.find(
      (order) => order.orderId === id || order._id === id,
    );
    if (foundOrder) return foundOrder;

    const response = await request<OrderResponse>(
      `/orders/${encodeURIComponent(id)}`,
      { headers: await getAuthorizationHeaders("orders") },
    );

    if (!response.success || !response.order) {
      throw new Error("The order response was not in the expected format.");
    }

    return response.order;
  },
  refreshOrderProgress: async (id: string): Promise<OrderRecord> => {
    const response = await request<OrderResponse>(
      `/orders/${encodeURIComponent(id)}/track`,
      { headers: await getAuthorizationHeaders("order tracking") },
    );

    if (!response.success || !response.order) {
      throw new Error("The order tracking response was not valid.");
    }

    return response.order;
  },
  saveOrderToHistory: async (order: OrderRecord): Promise<void> => {
    if (!order.orderId && !order._id) {
      throw new Error("The created order did not include an order ID.");
    }

    const savedOrders = await readLocalOrderHistory();
    const orderKey = order.orderId || order._id;
    const nextOrders = [
      order,
      ...savedOrders.filter(
        (saved) => (saved.orderId || saved._id) !== orderKey,
      ),
    ];
    await writeLocalOrderHistory(nextOrders);
  },
  createOrder: async (payload: CreateOrderPayload) => {
    const token = (await authStorage.getToken())?.trim();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await request<CreateOrderResponse>("/orders", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.success || !response.order) {
      throw new Error(response.message || "The order could not be created.");
    }

    await ordersApi.saveOrderToHistory(response.order);

    return {
      message: response.message || "Order saved successfully",
      order: response.order,
    };
  },
};

export interface Scanner {
  _id: string;
  deviceId: string;
  clinicName?: string;
  branch?: string;
  operatorName?: string;
  phone?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  battery?: number;
  speed?: number;
  status: "Available" | "Assigned" | "On The Way" | "Reached" | "Offline";
  lastSeen?: string;
}

export interface AvailableSlot {
  time: string;
  status: "Available" | "Booked" | "Queue";
  queue: number;
}

export interface BookingTrack {
  status?: Booking["status"];
  assignedAgentName?: string;
  assignedAgentPhone?: string;
  clinicLatitude?: number;
  clinicLongitude?: number;
  agentLatitude?: number;
  agentLongitude?: number;
  agentLocationUpdatedAt?: string;
}

export const bookingApi = {
  getBookings: async (params?: { date?: string; status?: string }) => {
    const search = new URLSearchParams();
    if (params?.date) search.append("date", params.date);
    if (params?.status) search.append("status", params.status);
    const query = search.toString();
    return request<Booking[]>(
      `/bookings${query ? `?${query}` : ""}`,
      { headers: await getAuthorizationHeaders() },
    );
  },
  getBookingById: async (id: string) => {
    const encodedId = encodeURIComponent(id);
    return request<Booking>(`/bookings/${encodedId}`, {
      headers: await getAuthorizationHeaders(),
    });
  },
  getAvailableSlots: (date: string) =>
    request<AvailableSlot[]>(`/bookings/slots?date=${encodeURIComponent(date)}`),
  createBooking: async (booking: Partial<Booking>) => {
    return request<Booking>("/bookings", {
      method: "POST",
      headers: await getAuthorizationHeaders(),
      body: JSON.stringify(booking),
    });
  },
  cancelBooking: async (id: string) =>
    request<Booking>(`/bookings/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
      headers: await getAuthorizationHeaders(),
    }),
  getTracking: async (id: string) =>
    request<BookingTrack>(`/bookings/${encodeURIComponent(id)}/track`, {
      headers: await getAuthorizationHeaders(),
    }),
};

export const scannerApi = {
  getScanners: () => request<Scanner[]>("/device"),
  getScannerById: (deviceId: string) =>
    request<Scanner>(`/device/by-id/${encodeURIComponent(deviceId)}`),
};

export interface UserPreferences {
  language?: string;
  pushEnabled?: boolean;
  orderUpdates?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  accountType: "Clinic" | "Dental Lab";
  organizationName?: string;
  city?: string;
  clinicAddress?: string;
  avatarUrl?: string;
  preferences?: UserPreferences;
  authProvider?: "local" | "google";
  isEmailVerified?: boolean;
}

export interface UpdateUserPayload {
  name?: string;
  phone?: string;
  organizationName?: string;
  city?: string;
  clinicAddress?: string;
  avatarUrl?: string;
  preferences?: UserPreferences;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>("/user-auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    accountType: "Clinic" | "Dental Lab";
    organizationName?: string;
    city?: string;
  }) =>
    request<AuthResponse>("/user-auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getCurrentUser: (token: string) =>
    request<{ success: boolean; user: User }>("/user-auth/me", {
      method: "GET",
      headers: { Authorization: "Bearer " + token },
    }),
  updateCurrentUser: async (payload: UpdateUserPayload, token?: string) => {
    const headers = token
      ? { Authorization: "Bearer " + token }
      : await getAuthorizationHeaders("profile");

    return request<{ success: boolean; message?: string; user: User }>(
      "/user-auth/me",
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload),
      },
    );
  },
  forgotPassword: (email: string) =>
    request<{ success: boolean; message: string }>("/user-auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string) =>
    request<{ success: boolean; message: string }>("/user-auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),
};

export default request;