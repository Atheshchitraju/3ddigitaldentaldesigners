import AsyncStorage from "@react-native-async-storage/async-storage";

export interface ScannerAgent {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  assignedScannerId: string;
  availability: "Available" | "Busy" | "Offline";
  status: "Active" | "Inactive";
  createdAt: string;
  lastLocation?: {
    latitude: number;
    longitude: number;
    heading?: number | null;
    speed?: number | null;
    updatedAt: string;
    isMoving?: boolean;
  };
}

export interface AgentBookingAssignment {
  bookingId: string;
  clinicName: string;
  city: string;
  bookingDate: string;
  bookingTime: string;
  scannerId: string;
  priority: string;
  clinicLatitude?: number;
  clinicLongitude?: number;
  agentLatitude?: number;
  agentLongitude?: number;
  clinicAddress?: string;
  assignedAgentId: string;
  assignedAgentName: string;
  assignedAgentPhone: string;
  status: "Pending" | "Assigned" | "OnTheWay" | "InProgress" | "Completed";
  updatedAt: string;
}

export type CreateScannerAgentInput = Pick<
  ScannerAgent,
  "name" | "email" | "phone" | "password" | "city" | "assignedScannerId"
>;

export type AgentLocationUpdate = Omit<
  NonNullable<ScannerAgent["lastLocation"]>,
  "isMoving"
>;

const AGENTS_KEY = "@ddd_scanner_agents";
const ASSIGNMENTS_KEY = "@ddd_agent_assignments";
const CURRENT_AGENT_KEY = "@ddd_current_scanner_agent";

async function loadList<T>(key: string, label: string): Promise<T[]> {
  const serialized = await AsyncStorage.getItem(key);
  if (!serialized) return [];

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      throw new Error("Stored value is not a list.");
    }
    return parsed as T[];
  } catch (error) {
    throw new Error(
      `${label} could not be read: ${
        error instanceof Error ? error.message : "invalid stored data"
      }`,
    );
  }
}

async function saveList<T>(key: string, values: T[]) {
  await AsyncStorage.setItem(key, JSON.stringify(values));
}

export async function loadAgents(): Promise<ScannerAgent[]> {
  return loadList<ScannerAgent>(AGENTS_KEY, "Scanner agents");
}

export function getDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(lat2 - lat1);
  const longitudeDelta = toRadians(lng2 - lng1);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return (
    6371 *
    2 *
    Math.atan2(Math.sqrt(Math.min(1, haversine)), Math.sqrt(1 - Math.min(1, haversine)))
  );
}

export function estimateEtaMinutes(distanceKm: number): number {
  return Math.ceil((Math.max(0, distanceKm) / 20) * 60);
}

export async function updateAgentLocation(
  agentId: string,
  location: AgentLocationUpdate,
): Promise<ScannerAgent> {
  const agents = await loadAgents();
  const agent = agents.find((item) => item.id === agentId);
  if (!agent) throw new Error("Scanner Agent was not found.");

  const previous = agent.lastLocation;
  const movedDistanceKm = previous
    ? getDistanceKm(
        previous.latitude,
        previous.longitude,
        location.latitude,
        location.longitude,
      )
    : 0;
  const isMoving =
    (typeof location.speed === "number" && location.speed > 0.8) ||
    movedDistanceKm >= 0.01;
  const updatedAgent: ScannerAgent = {
    ...agent,
    lastLocation: { ...location, isMoving },
  };

  await saveList(
    AGENTS_KEY,
    agents.map((item) => (item.id === agentId ? updatedAgent : item)),
  );
  return updatedAgent;
}

export async function createAgent(
  input: CreateScannerAgentInput,
): Promise<ScannerAgent> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const city = input.city.trim();
  const assignedScannerId = input.assignedScannerId.trim();

  if (
    !name ||
    !email ||
    !phone ||
    !input.password ||
    !city ||
    !assignedScannerId
  ) {
    throw new Error("Complete all Scanner Agent fields before saving.");
  }

  const agents = await loadAgents();
  if (agents.some((agent) => agent.email.toLowerCase() === email)) {
    throw new Error("A Scanner Agent with this email already exists.");
  }

  const agent: ScannerAgent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    email,
    phone,
    password: input.password,
    city,
    assignedScannerId,
    availability: "Available",
    status: "Active",
    createdAt: new Date().toISOString(),
  };
  await saveList(AGENTS_KEY, [...agents, agent]);
  return agent;
}

export async function toggleAgentStatus(id: string): Promise<ScannerAgent> {
  const agents = await loadAgents();
  const agent = agents.find((item) => item.id === id);
  if (!agent) throw new Error("Scanner Agent was not found.");

  const updatedAgent = {
    ...agent,
    status: agent.status === "Active" ? "Inactive" as const : "Active" as const,
  };
  await saveList(
    AGENTS_KEY,
    agents.map((item) => (item.id === id ? updatedAgent : item)),
  );
  return updatedAgent;
}

export async function setAgentAvailability(
  id: string,
  availability: ScannerAgent["availability"],
): Promise<ScannerAgent> {
  const agents = await loadAgents();
  const agent = agents.find((item) => item.id === id);
  if (!agent) throw new Error("Scanner Agent was not found.");

  const updatedAgent = { ...agent, availability };
  await saveList(
    AGENTS_KEY,
    agents.map((item) => (item.id === id ? updatedAgent : item)),
  );
  return updatedAgent;
}

export async function loadAssignments(): Promise<AgentBookingAssignment[]> {
  return loadList<AgentBookingAssignment>(ASSIGNMENTS_KEY, "Agent assignments");
}

export async function assignBookingToAgent(
  assignment: Pick<
    AgentBookingAssignment,
    | "bookingId"
    | "clinicName"
    | "city"
    | "bookingDate"
    | "bookingTime"
    | "scannerId"
    | "priority"
    | "clinicLatitude"
    | "clinicLongitude"
    | "clinicAddress"
  >,
  agent: ScannerAgent,
): Promise<AgentBookingAssignment> {
  if (agent.status !== "Active") {
    throw new Error("Only active Scanner Agents can receive assignments.");
  }
  if (agent.availability !== "Available") {
    throw new Error("Only available Scanner Agents can receive assignments.");
  }

  const assignments = await loadAssignments();
  const updatedAssignment: AgentBookingAssignment = {
    ...assignment,
    assignedAgentId: agent.id,
    assignedAgentName: agent.name,
    assignedAgentPhone: agent.phone,
    status: "Assigned",
    updatedAt: new Date().toISOString(),
  };
  await saveList(ASSIGNMENTS_KEY, [
    ...assignments.filter((item) => item.bookingId !== assignment.bookingId),
    updatedAssignment,
  ]);
  return updatedAssignment;
}

export async function updateAssignmentStatus(
  bookingId: string,
  status: AgentBookingAssignment["status"],
): Promise<AgentBookingAssignment> {
  const assignments = await loadAssignments();
  const assignment = assignments.find((item) => item.bookingId === bookingId);
  if (!assignment) throw new Error("Booking assignment was not found.");

  const updatedAssignment = {
    ...assignment,
    status,
    updatedAt: new Date().toISOString(),
  };
  await saveList(
    ASSIGNMENTS_KEY,
    assignments.map((item) =>
      item.bookingId === bookingId ? updatedAssignment : item,
    ),
  );
  return updatedAssignment;
}

export async function authenticateLocalAgent(
  email: string,
  password: string,
): Promise<ScannerAgent | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const agents = await loadAgents();
  return (
    agents.find(
      (agent) =>
        agent.status === "Active" &&
        agent.email.toLowerCase() === normalizedEmail &&
        agent.password === password,
    ) || null
  );
}

export async function saveCurrentLocalAgentId(id: string): Promise<void> {
  await AsyncStorage.setItem(CURRENT_AGENT_KEY, id);
}

export async function getCurrentLocalAgentId(): Promise<string | null> {
  return AsyncStorage.getItem(CURRENT_AGENT_KEY);
}

export async function clearCurrentLocalAgentId(): Promise<void> {
  await AsyncStorage.removeItem(CURRENT_AGENT_KEY);
}

export async function getCurrentActiveLocalAgent(): Promise<ScannerAgent | null> {
  const id = await getCurrentLocalAgentId();
  if (!id) return null;

  const agents = await loadAgents();
  return agents.find((agent) => agent.id === id && agent.status === "Active") || null;
}
