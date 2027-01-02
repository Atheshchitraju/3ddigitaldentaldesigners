import { API_BASE_URL } from "./api";
import { fetchJsonWithTimeout } from "./http";

export class StaffApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "StaffApiError";
  }
}

export interface EmployeeProfile {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone?: string;
  role: "Admin" | "Employee";
  department: "Designer" | "Printer" | "Metalist" | "Ceramist" | "QC" | "Dispatch";
  status: "Active" | "Inactive";
  workingStatus?: "Available" | "Busy" | "Leave";
}

export interface EmployeeDashboard {
  success: boolean;
  employee: EmployeeProfile;
  statistics: {
    total: number;
    new: number;
    pending: number;
    completed: number;
  };
  orders: OrderRecord[];
}

export interface OrderStage {
  assignedTo?: string;
  assignedAt?: string;
  startedAt?: string;
  completedAt?: string;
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
  remarks?: string;
  designer?: string;
  status?: string;
  deliveryDate?: string;
  deliveredAt?: string;
  amount?: number;
  quantity?: number;
  paymentMode?: "prepaid" | "postpaid";
  paymentStatus?: "pending" | "paid" | "failed" | "refunded";
  paymentDetails?: {
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
    paidAt?: string;
    refundedAt?: string;
    refundId?: string;
    paymentMethod?: string;
  };
  createdAt?: string;
  updatedAt?: string;
  production?: {
    currentStage?: string;
    designer?: OrderStage;
    printing?: OrderStage;
    metalist?: OrderStage;
    ceramist?: OrderStage;
    qc?: OrderStage;
    dispatch?: OrderStage;
    delivery?: { deliveredAt?: string };
    activity?: {
      stage?: string;
      action?: string;
      user?: string;
      note?: string;
      createdAt?: string;
    }[];
  };
}

export interface EmployeeRecord {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  phone?: string;
  role: "Admin" | "Employee";
  department?: "Designer" | "Printer" | "Metalist" | "Ceramist" | "QC" | "Dispatch";
  workingStatus?: "Available" | "Busy" | "Leave";
  status: "Active" | "Inactive";
}

export interface ClinicRecord {
  _id: string;
  name?: string;
  clinicName?: string;
  address?: string;
  city?: string;
  isApproved?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface DeviceRecord {
  _id?: string;
  deviceId: string;
  clinicName?: string;
  branch?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  battery?: number;
  status?: string;
  lastSeen?: string;
}

export interface ScannerBookingRecord {
  _id?: string;
  bookingId?: string;
  clinicName?: string;
  clinicAddress?: string;
  clinicLatitude?: number;
  clinicLongitude?: number;
  latitude?: number;
  longitude?: number;
  doctorName?: string;
  city?: string;
  phone?: string;
  scannerId?: string;
  operatorName?: string;
  bookingDate?: string;
  bookingTime?: string;
  status?: string;
  priority?: string;
  assignedAgentName?: string;
  assignedAgentPhone?: string;
  agentLatitude?: number;
  agentLongitude?: number;
  agentLocationUpdatedAt?: string;
}

async function staffRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetchJsonWithTimeout(`${API_BASE_URL}${endpoint}`, {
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
    throw new StaffApiError(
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
        : "Staff request failed";
    throw new StaffApiError(message, response.status);
  }

  return data as T;
}

export const staffApi = {
  adminLogin: (email: string, password: string) =>
    staffRequest<{ success: boolean; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  employeeLogin: (email: string, password: string) =>
    staffRequest<{
      success: boolean;
      token: string;
      employee: EmployeeProfile;
    }>("/employee/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  getEmployeeDashboard: (token: string) =>
    staffRequest<EmployeeDashboard>("/employee/dashboard", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  getAdminOrders: (token: string) =>
    staffRequest<{ success: boolean; orders: OrderRecord[] }>("/orders", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  getAdminOrder: (token: string, orderId: string) =>
    staffRequest<{ success: boolean; order: OrderRecord }>(
      `/orders/${encodeURIComponent(orderId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    ),

  updateAdminOrder: (token: string, orderId: string, updates: Record<string, unknown>) =>
    staffRequest<{ success: boolean; order: OrderRecord }>(
      `/orders/${encodeURIComponent(orderId)}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(updates),
      },
    ),

  getEmployees: (token: string, department?: string) =>
    staffRequest<{ success: boolean; employees: EmployeeRecord[] }>(
      `/employees${department ? `?department=${encodeURIComponent(department)}` : ""}`,
      { headers: { Authorization: `Bearer ${token}` } },
    ),

  createEmployee: (
    token: string,
    employee: {
      name: string;
      email: string;
      phone: string;
      password: string;
      role: "Employee" | "Admin";
      department?: string;
    },
  ) =>
    staffRequest<{ success: boolean; message: string; employee: EmployeeRecord }>(
      "/employees",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(employee),
      },
    ),

  toggleEmployee: (token: string, id: string) =>
    staffRequest<{ success: boolean; employee: EmployeeRecord }>(
      `/employees/${encodeURIComponent(id)}/toggle`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  deleteEmployee: (token: string, id: string) =>
    staffRequest<{ success: boolean }>(
      `/employees/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  getClinics: () =>
    staffRequest<ClinicRecord[]>("/clinics/all"),

  approveClinic: (id: string) =>
    staffRequest<ClinicRecord>(`/clinics/approve/${encodeURIComponent(id)}`, {
      method: "PUT",
    }),

  rejectClinic: (id: string) =>
    staffRequest<{ message: string }>(`/clinics/reject/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  updateClinicLocation: (id: string, latitude: number, longitude: number) =>
    staffRequest<ClinicRecord>(`/clinics/location/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ latitude, longitude }),
    }),

  getDevices: () =>
    staffRequest<DeviceRecord[]>("/device"),

  getScannerBookings: (token: string) =>
    staffRequest<ScannerBookingRecord[] | { success: boolean; bookings: ScannerBookingRecord[] }>(
      "/bookings",
      { headers: { Authorization: `Bearer ${token}` } },
    ),

  getAdminScannerBookings: (token: string) =>
    staffRequest<ScannerBookingRecord[]>(
      "/admin/scanner-bookings",
      { headers: { Authorization: `Bearer ${token}` } },
    ),

  assignScannerBooking: (
    token: string,
    bookingId: string,
    assignment: { agentId: string; agentName: string; agentPhone: string },
  ) =>
    staffRequest<ScannerBookingRecord>(
      `/admin/scanner-bookings/${encodeURIComponent(bookingId)}/assign`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(assignment),
      },
    ),

  getAgentScannerBookings: (token: string) =>
    staffRequest<ScannerBookingRecord[]>(
      "/agent/scanner-bookings",
      { headers: { Authorization: `Bearer ${token}` } },
    ),

  updateAgentScannerLocation: (
    token: string,
    bookingId: string,
    location: {
      agentLatitude: number;
      agentLongitude: number;
      agentHeading?: number | null;
      agentSpeed?: number | null;
      status?: string;
    },
  ) =>
    staffRequest<ScannerBookingRecord>(
      `/agent/scanner-bookings/${encodeURIComponent(bookingId)}/location`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(location),
      },
    ),

  assignStage: (
    token: string,
    orderId: string,
    stage: "designer" | "printing" | "metalist" | "ceramist" | "qc" | "dispatch",
    field: "designer" | "printer" | "metalist" | "ceramist" | "qc" | "dispatcher",
    employeeName: string,
  ) =>
    staffRequest<{ success: boolean; message: string; order: OrderRecord }>(
      `/production/${encodeURIComponent(orderId)}/${stage}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [field]: employeeName }),
      },
    ),

  startStage: (
    token: string,
    orderId: string,
    stage: "design" | "printing" | "metalist" | "ceramist" | "qc" | "dispatch",
  ) =>
    staffRequest<{ success: boolean; message: string; order: OrderRecord }>(
      `/production/${encodeURIComponent(orderId)}/${stage}/start`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  completeStage: (
    token: string,
    orderId: string,
    stage: "design" | "printing" | "metalist" | "ceramist" | "qc" | "dispatch",
  ) =>
    staffRequest<{ success: boolean; message: string; order: OrderRecord }>(
      `/production/${encodeURIComponent(orderId)}/${stage}/complete`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  markDelivered: (token: string, orderId: string) =>
    staffRequest<{ success: boolean; message: string; order: OrderRecord }>(
      `/production/${encodeURIComponent(orderId)}/delivered`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),
};
