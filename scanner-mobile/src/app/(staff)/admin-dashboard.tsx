import React, {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  ListRenderItem,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { AppLogo } from "../../components/AppLogo";
import { useStaffAuth } from "../../services/StaffAuthContext";
import {
  ClinicRecord,
  DeviceRecord,
  EmployeeRecord,
  OrderRecord,
  OrderStage,
  ScannerBookingRecord,
  StaffApiError,
  staffApi,
} from "../../services/staffApi";
import {
  AgentBookingAssignment,
  CreateScannerAgentInput,
  ScannerAgent,
  assignBookingToAgent,
  createAgent,
  estimateEtaMinutes,
  getDistanceKm,
  loadAgents,
  loadAssignments,
  setAgentAvailability,
  toggleAgentStatus,
} from "../../services/scannerAgentsStore";
import { ScannerLoader } from "../../components/ScannerLoader";

type Section = "today" | "orders" | "employees" | "clinics" | "scanners" | "agents" | "bookings";
type DetailTab = "all" | "details" | "payment" | "stages" | "activity";
type Stage = "design" | "printing" | "metalist" | "ceramist" | "qc" | "dispatch";
type AssignStage = "designer" | "printing" | "metalist" | "ceramist" | "qc" | "dispatch";
type AssignField = "designer" | "printer" | "metalist" | "ceramist" | "qc" | "dispatcher";

const THEME = {
  canvas: "#FAF8FC",
  surface: "#FFFFFF",
  surfaceSoft: "#F4EFF9",
  border: "#E6DDF0",
  plum: "#3A145C",
  plumDeep: "#230A43",
  muted: "#6E657A",
  ink: "#1E1626",
  gold: "#C89B3C",
  goldSoft: "#FFF6DF",
  goldBorder: "#E8CF96",
  goldText: "#F7E5B2",
  successBg: "#E8F7EE",
  successFg: "#157A4B",
  dangerBg: "#FDF0F2",
  dangerFg: "#A61B36",
};

const SECTIONS: { key: Section; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "orders", label: "Orders" },
  { key: "employees", label: "Employees" },
  { key: "clinics", label: "Clinics" },
  { key: "scanners", label: "Scanners" },
  { key: "agents", label: "Scanner Agents" },
  { key: "bookings", label: "Scanner Bookings" },
];

const DETAIL_TABS: { key: DetailTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "details", label: "Details" },
  { key: "payment", label: "Payment" },
  { key: "stages", label: "Stages" },
  { key: "activity", label: "Activity" },
];

const STATUS_FILTERS = [
  "All",
  "Placed",
  "Accepted",
  "Designing",
  "Printing",
  "Metalist",
  "Ceramist",
  "QC",
  "Dispatch",
  "Completed",
  "Delivered",
  "Rejected",
];
const ORDER_STATUSES = [
  "Placed",
  "Accepted",
  "Designing",
  "Printing",
  "Metalist",
  "Ceramist",
  "QC",
  "Dispatch",
  "Completed",
  "Delivered",
  "Rejected",
];
const DEPARTMENTS = ["All", "Designer", "Printer", "Metalist", "Ceramist", "QC", "Dispatch"];
const EMPLOYEE_DEPARTMENTS = DEPARTMENTS.filter((item) => item !== "All");

const STAGE_LIST: { label: string; stage: Stage; assign: AssignStage }[] = [
  { label: "Designer", stage: "design", assign: "designer" },
  { label: "Printing", stage: "printing", assign: "printing" },
  { label: "Metalist", stage: "metalist", assign: "metalist" },
  { label: "Ceramist", stage: "ceramist", assign: "ceramist" },
  { label: "QC", stage: "qc", assign: "qc" },
  { label: "Dispatch", stage: "dispatch", assign: "dispatch" },
];

const ASSIGN_FIELD: Record<AssignStage, AssignField> = {
  designer: "designer",
  printing: "printer",
  metalist: "metalist",
  ceramist: "ceramist",
  qc: "qc",
  dispatch: "dispatcher",
};

const ASSIGN_DEPARTMENT: Record<AssignStage, string> = {
  designer: "Designer",
  printing: "Printer",
  metalist: "Metalist",
  ceramist: "Ceramist",
  qc: "QC",
  dispatch: "Dispatch",
};

const EMPTY_EMPLOYEE_FORM = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "Employee" as "Employee" | "Admin",
  department: "Designer",
};

const EMPTY_SCANNER_AGENT_FORM: CreateScannerAgentInput = {
  name: "",
  email: "",
  phone: "",
  password: "",
  city: "",
  assignedScannerId: "",
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function formatDate(value?: string) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not provided" : date.toLocaleString();
}

function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isTodayDate(
  value?: string | Date,
  todayDateKey: string = getTodayDateKey(),
): boolean {
  if (!value) return false;

  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return false;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}` === todayDateKey;
}

function isUnauthorized(error: unknown) {
  return error instanceof StaffApiError && (error.status === 401 || error.status === 403);
}

function detailValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  if (typeof value === "string") return value;
  return "—";
}

function stageInfoOf(order: OrderRecord, key: AssignStage): OrderStage | undefined {
  const p = order.production;
  switch (key) {
    case "designer":
      return p?.designer;
    case "printing":
      return p?.printing;
    case "metalist":
      return p?.metalist;
    case "ceramist":
      return p?.ceramist;
    case "qc":
      return p?.qc;
    default:
      return p?.dispatch;
  }
}

function statusTone(status?: string) {
  switch (status) {
    case "Placed":
      return { bg: "#FFF6DF", fg: "#8A5A00" };
    case "Accepted":
      return { bg: "#E6F2FF", fg: "#1D5FA7" };
    case "Received":
      return { bg: "#EFEAFF", fg: "#4C2A85" };
    case "Designing":
      return { bg: "#F9E8FF", fg: "#7E2296" };
    case "Printing":
      return { bg: "#E4F7F5", fg: "#0F6E66" };
    case "Metalist":
      return { bg: "#F3EFEA", fg: "#6B4E32" };
    case "Ceramist":
      return { bg: "#FFF0E6", fg: "#9A4712" };
    case "QC":
      return { bg: "#E8F4FD", fg: "#185A8C" };
    case "Dispatch":
      return { bg: "#EEF2FF", fg: "#3730A3" };
    case "Delivered":
    case "Completed":
      return { bg: THEME.successBg, fg: THEME.successFg };
    case "Rejected":
      return { bg: THEME.dangerBg, fg: THEME.dangerFg };
    default:
      return { bg: THEME.surfaceSoft, fg: THEME.plum };
  }
}

const PROGRESS_FALLBACKS: Record<string, number> = {
  placed: 10,
  received: 15,
  accepted: 20,
  designing: 35,
  printing: 50,
  metalist: 65,
  ceramist: 75,
  qc: 85,
  dispatch: 95,
  completed: 100,
  delivered: 100,
};

function progressFallback(stage?: string) {
  return PROGRESS_FALLBACKS[stage?.trim().toLowerCase() || ""] || 0;
}

function progressOf(order: OrderRecord) {
  let done = 0;
  for (const item of STAGE_LIST) {
    const stage = stageInfoOf(order, item.assign);
    if (stage?.completedAt) done += 1;
    else if (stage?.startedAt || stage?.assignedAt) done += 0.5;
  }
  const total = STAGE_LIST.length;
  const computedPct = total ? Math.round((done / total) * 100) : 0;
  const fallbackPct = Math.max(
    progressFallback(order.production?.currentStage),
    progressFallback(order.status),
  );
  return { pct: Math.max(computedPct, fallbackPct) };
}

/* ------------------------------------------------------------------ */
/* Small components (Android-safe static Pressable styles)             */
/* ------------------------------------------------------------------ */

const Button = memo(function Button({
  label,
  onPress,
  variant = "primary",
  small,
  disabled,
  grow,
  busy,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "gold" | "danger";
  small?: boolean;
  disabled?: boolean;
  grow?: boolean;
  busy?: boolean;
}) {
  const isDisabled = !!disabled || !!busy;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      android_ripple={{ color: "rgba(255,255,255,0.16)" }}
      style={[
        small ? styles.smallButton : styles.primaryButton,
        variant === "gold" && styles.goldButton,
        variant === "danger" && styles.deleteButton,
        grow && styles.grow,
        isDisabled && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={
            variant === "danger"
              ? THEME.dangerFg
              : variant === "gold"
                ? THEME.plumDeep
                : THEME.goldText
          }
        />
      ) : (
        <Text
          numberOfLines={1}
          style={[
            small ? styles.smallButtonText : styles.primaryButtonText,
            variant === "gold" && styles.goldButtonText,
            variant === "danger" && styles.deleteButtonText,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
});

const Chip = memo(function Chip({
  label,
  active,
  disabled,
  onSelect,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onSelect: (label: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => onSelect(label)}
      android_ripple={{ color: "rgba(58,20,92,0.12)" }}
      style={[
        styles.chip,
        active ? styles.chipActive : styles.chipInactive,
        disabled && styles.disabled,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextInactive]}
      >
        {label}
      </Text>
    </Pressable>
  );
});

const ChipRow = memo(function ChipRow({
  items,
  selected,
  onSelect,
}: {
  items: string[];
  selected: string;
  onSelect: (label: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      keyboardShouldPersistTaps="handled"
    >
      {items.map((item) => (
        <Chip key={item} label={item} active={selected === item} onSelect={onSelect} />
      ))}
    </ScrollView>
  );
});

const DetailRow = memo(function DetailRow({ label, value }: { label: string; value: unknown }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} selectable>
        {detailValue(value)}
      </Text>
    </View>
  );
});

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const StatusBadge = memo(function StatusBadge({ status }: { status?: string }) {
  const tone = statusTone(status);
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.badgeText, { color: tone.fg }]} numberOfLines={1}>
        {status || "Placed"}
      </Text>
    </View>
  );
});

const StagePill = memo(function StagePill({ stage }: { stage?: string }) {
  const label = stage || "Received";
  const tone = statusTone(label);
  return (
    <View style={[styles.stagePill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.stagePillText, { color: tone.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
});

const ProgressBar = memo(function ProgressBar({
  pct,
  fillColor,
}: {
  pct: number;
  fillColor?: string;
}) {
  return (
    <View style={styles.progressRow}>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${pct}%`, backgroundColor: fillColor || THEME.gold },
          ]}
        />
      </View>
      <Text style={styles.progressText}>
        {pct}%
      </Text>
    </View>
  );
});

function Avatar({ name }: { name?: string }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{(name || "?").trim().charAt(0).toUpperCase() || "?"}</Text>
    </View>
  );
}

function BottomSheet({
  visible,
  title,
  onClose,
  children,
  keyboard,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  keyboard?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const sheet = (
    <View style={styles.modalBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.modalCard}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle} numberOfLines={1}>
            {title}
          </Text>
          <Pressable style={styles.modalClose} onPress={onClose}>
            <Text style={styles.modalCloseText}>Close</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[styles.modalContent, { paddingBottom: insets.bottom + 30 }]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </View>
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {keyboard ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {sheet}
        </KeyboardAvoidingView>
      ) : (
        sheet
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* List cards (memoized)                                               */
/* ------------------------------------------------------------------ */

const OrderCard = memo(function OrderCard({
  order,
  onPress,
  highlightToday = false,
}: {
  order: OrderRecord;
  onPress: (order: OrderRecord) => void;
  highlightToday?: boolean;
}) {
  const progress = progressOf(order);
  const stageLabel = order.production?.currentStage || "Received";
  const stageColor = statusTone(stageLabel).fg;
  return (
    <Pressable
      style={styles.card}
      onPress={() => onPress(order)}
      android_ripple={{ color: "rgba(58,20,92,0.08)" }}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {order.orderId || order._id}
        </Text>
        <View style={styles.cardHeaderActions}>
          {highlightToday ? <Text style={styles.todayPill}>Today</Text> : null}
          <StatusBadge status={order.status} />
        </View>
      </View>
      <Text style={styles.patientText} numberOfLines={1}>
        {order.patientName || "Patient"}
      </Text>
      <Text style={styles.cardText} numberOfLines={1}>
        {order.product || "Product"} · {order.clinic || "Clinic not provided"}
      </Text>
      <View style={styles.cardFooter}>
        <StagePill stage={stageLabel} />
        <ProgressBar pct={progress.pct} fillColor={stageColor} />
      </View>
    </Pressable>
  );
});

const EmployeeCard = memo(function EmployeeCard({
  employee,
  busy,
  onToggle,
  onDelete,
}: {
  employee: EmployeeRecord;
  busy: boolean;
  onToggle: (employee: EmployeeRecord) => void;
  onDelete: (employee: EmployeeRecord) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.rowCenter}>
        <Avatar name={employee.name} />
        <View style={styles.flex}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {employee.name}
          </Text>
          <Text style={styles.cardTextTight} numberOfLines={2}>
            {employee.employeeId} · {employee.department || "No department"} · {employee.role}
          </Text>
        </View>
        {employee.status ? (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: employee.status === "Active" ? THEME.successBg : THEME.dangerBg,
                marginLeft: 8,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: employee.status === "Active" ? THEME.successFg : THEME.dangerFg },
              ]}
            >
              {employee.status}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Button
          small
          grow
          busy={busy}
          label={employee.status === "Active" ? "Deactivate" : "Activate"}
          onPress={() => onToggle(employee)}
        />
        <Button small grow busy={busy} variant="danger" label="Delete" onPress={() => onDelete(employee)} />
      </View>
    </View>
  );
});

const ClinicCard = memo(function ClinicCard({
  clinic,
  busy,
  onApprove,
  onReject,
  onUpdateCoordinates,
}: {
  clinic: ClinicRecord;
  busy: boolean;
  onApprove: (clinic: ClinicRecord) => void;
  onReject: (clinic: ClinicRecord) => void;
  onUpdateCoordinates: (clinic: ClinicRecord, latitude: string, longitude: string) => void;
}) {
  const [latitude, setLatitude] = useState(clinic.latitude?.toString() || "");
  const [longitude, setLongitude] = useState(clinic.longitude?.toString() || "");

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {clinic.name || clinic.clinicName || "Clinic"}
        </Text>
        <View style={[styles.badge, { backgroundColor: clinic.isApproved ? THEME.successBg : THEME.goldSoft }]}>
          <Text style={[styles.badgeText, { color: clinic.isApproved ? THEME.successFg : "#8A5A00" }]}>
            {clinic.isApproved ? "Approved" : "Pending"}
          </Text>
        </View>
      </View>
      <Text style={styles.cardText}>
        {clinic.address || "Address not provided"} · {clinic.city || ""}
      </Text>
      <View style={styles.coordinateRow}>
        <TextInput
          value={latitude}
          onChangeText={setLatitude}
          placeholder="Latitude"
          placeholderTextColor="#94A3B8"
          keyboardType="decimal-pad"
          style={styles.coordinateInput}
        />
        <TextInput
          value={longitude}
          onChangeText={setLongitude}
          placeholder="Longitude"
          placeholderTextColor="#94A3B8"
          keyboardType="decimal-pad"
          style={styles.coordinateInput}
        />
      </View>
      <View style={styles.actions}>
        <Button small grow busy={busy} label="Approve" onPress={() => onApprove(clinic)} />
        <Button small grow busy={busy} variant="danger" label="Reject" onPress={() => onReject(clinic)} />
      </View>
      <Button
        busy={busy}
        label="Update Coordinates"
        onPress={() => onUpdateCoordinates(clinic, latitude, longitude)}
      />
    </View>
  );
});

const DeviceCard = memo(function DeviceCard({
  device,
  online,
}: {
  device: DeviceRecord;
  online: boolean;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {device.deviceId}
        </Text>
        <Text style={[styles.statusBadge, online ? styles.online : styles.offline]}>
          {online ? "Online" : "Offline"}
        </Text>
      </View>
      <Text style={styles.cardText}>
        {device.clinicName || "Clinic not assigned"} · {device.city || "City not provided"}
      </Text>
      <Text style={styles.cardText}>
        Battery: {typeof device.battery === "number" ? `${device.battery}%` : "Not provided"}
      </Text>
      <Text style={styles.cardText}>Last seen: {formatDate(device.lastSeen)}</Text>
    </View>
  );
});

function getBookingId(booking: ScannerBookingRecord) {
  return booking.bookingId || booking._id || "";
}

function getAgentGpsStatus(agent?: ScannerAgent) {
  if (!agent?.lastLocation) return "No GPS";
  return agent.lastLocation.isMoving ? "Moving" : "Stationary";
}

function formatGpsUpdatedAt(value?: string) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function getRemainingDistance(
  agent?: ScannerAgent,
  assignment?: AgentBookingAssignment,
) {
  if (
    typeof assignment?.clinicLatitude !== "number" ||
    typeof assignment.clinicLongitude !== "number"
  ) {
    return null;
  }
  const agentLatitude =
    agent?.lastLocation?.latitude ?? assignment.agentLatitude;
  const agentLongitude =
    agent?.lastLocation?.longitude ?? assignment.agentLongitude;
  if (
    typeof agentLatitude !== "number" ||
    typeof agentLongitude !== "number"
  ) {
    return null;
  }
  return getDistanceKm(
    agentLatitude,
    agentLongitude,
    assignment.clinicLatitude,
    assignment.clinicLongitude,
  );
}

const BookingCard = memo(function BookingCard({
  booking,
  assignment,
  agent,
  onAssignAgent,
  onTrackLocation,
  highlightToday = false,
}: {
  booking: ScannerBookingRecord;
  assignment?: AgentBookingAssignment;
  agent?: ScannerAgent;
  onAssignAgent: (booking: ScannerBookingRecord) => void;
  onTrackLocation: (assignment: AgentBookingAssignment) => void;
  highlightToday?: boolean;
}) {
  const distance = getRemainingDistance(agent, assignment);
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {booking.bookingId || booking._id || "Scanner booking"}
        </Text>
        <View style={styles.cardHeaderActions}>
          {highlightToday ? <Text style={styles.todayPill}>Today</Text> : null}
          {booking.status ? <StatusBadge status={booking.status} /> : null}
        </View>
      </View>
      <Text style={styles.cardText}>{booking.clinicName || "Clinic not provided"}</Text>
      <Text style={styles.cardText}>
        {[booking.bookingDate, booking.bookingTime].filter(Boolean).join(" · ") || "Schedule not provided"}
      </Text>
      <Text style={styles.cardText}>Scanner: {booking.scannerId || "Not provided"}</Text>
      {booking.city ? <Text style={styles.cardText}>City: {booking.city}</Text> : null}
      {booking.priority ? <Text style={styles.cardText}>Priority: {booking.priority}</Text> : null}
      {assignment ? (
        <>
          <View style={styles.assignmentOverlay}>
            <Text style={styles.assignmentName}>
              Assigned to {assignment.assignedAgentName}
            </Text>
            <Text style={styles.assignmentStatus}>{assignment.status}</Text>
          </View>
          <Text style={styles.cardText}>
            GPS: {getAgentGpsStatus(agent)} · Updated{" "}
            {formatGpsUpdatedAt(agent?.lastLocation?.updatedAt)}
          </Text>
          <Text style={styles.cardText}>
            Remaining distance: {distance === null ? "Unavailable" : `${distance.toFixed(1)} km`}
            {distance === null ? "" : ` · ETA ~${estimateEtaMinutes(distance)} min`}
          </Text>
          <Button
            small
            variant="gold"
            label="Track Location"
            onPress={() => onTrackLocation(assignment)}
          />
        </>
      ) : null}
      <Button
        small
        variant="gold"
        label="Assign Agent"
        onPress={() => onAssignAgent(booking)}
      />
    </View>
  );
});

const ScannerAgentCard = memo(function ScannerAgentCard({
  agent,
  assignment,
  busy,
  onToggleStatus,
  onSetAvailability,
}: {
  agent: ScannerAgent;
  assignment?: AgentBookingAssignment;
  busy: boolean;
  onToggleStatus: (agent: ScannerAgent) => void;
  onSetAvailability: (agent: ScannerAgent) => void;
}) {
  const distance = getRemainingDistance(agent, assignment);
  const availabilityColor =
    agent.availability === "Available"
      ? THEME.successFg
      : agent.availability === "Busy"
        ? "#8A5A00"
        : THEME.muted;
  const nextAvailability =
    agent.availability === "Available"
      ? "Busy"
      : agent.availability === "Busy"
        ? "Offline"
        : "Available";

  return (
    <View style={styles.card}>
      <View style={styles.agentIdentity}>
        <Avatar name={agent.name} />
        <View style={styles.flex}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {agent.name}
          </Text>
          <Text style={styles.cardText} numberOfLines={1}>
            {agent.email}
          </Text>
        </View>
      </View>
      <Text style={styles.cardText}>City: {agent.city}</Text>
      <Text style={styles.cardText}>
        Assigned scanner: {agent.assignedScannerId}
      </Text>
      <Text style={styles.cardText}>
        GPS: {getAgentGpsStatus(agent)} · Updated{" "}
        {formatGpsUpdatedAt(agent.lastLocation?.updatedAt)}
      </Text>
      <Text style={styles.cardText}>
        Remaining distance to clinic:{" "}
        {distance === null ? "Unavailable" : `${distance.toFixed(1)} km`}
        {distance === null ? "" : ` · ETA ~${estimateEtaMinutes(distance)} min`}
      </Text>
      <View style={styles.agentBadgeRow}>
        <Text
          style={[
            styles.agentBadge,
            agent.status === "Active" ? styles.agentActive : styles.agentInactive,
          ]}
        >
          {agent.status}
        </Text>
        <Text
          style={[
            styles.agentBadge,
            {
              backgroundColor:
                agent.availability === "Available"
                  ? THEME.successBg
                  : agent.availability === "Busy"
                    ? THEME.goldSoft
                    : THEME.surfaceSoft,
              color: availabilityColor,
            },
          ]}
        >
          {agent.availability}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          small
          grow
          busy={busy}
          variant={agent.status === "Active" ? "danger" : "primary"}
          label={agent.status === "Active" ? "Deactivate" : "Activate"}
          onPress={() => onToggleStatus(agent)}
        />
        <Button
          small
          grow
          busy={busy}
          variant="gold"
          label={`Set ${nextAvailability}`}
          onPress={() => onSetAvailability(agent)}
        />
      </View>
    </View>
  );
});

const StageCard = memo(function StageCard({
  order,
  label,
  stage,
  assign,
  busyPrefix,
  onAssign,
  onAction,
}: {
  order: OrderRecord;
  label: string;
  stage: Stage;
  assign: AssignStage;
  busyPrefix: string;
  onAssign: (order: OrderRecord, stage: AssignStage) => void;
  onAction: (order: OrderRecord, action: "start" | "complete", stage: Stage) => void;
}) {
  const info = stageInfoOf(order, assign);
  const starting = busyPrefix === `stage-${stage}-start`;
  const completing = busyPrefix === `stage-${stage}-complete`;
  const assigning = busyPrefix === `assign-${assign}`;

  return (
    <View style={styles.stageCard}>
      <View style={styles.rowCenter}>
        <View
          style={[
            styles.stageDot,
            {
              backgroundColor: info?.completedAt
                ? THEME.successFg
                : info?.startedAt
                  ? THEME.gold
                  : THEME.border,
            },
          ]}
        />
        <Text style={[styles.stageCardTitle, styles.flex]}>{label}</Text>
        <Text style={styles.stageState}>
          {info?.completedAt ? "Completed" : info?.startedAt ? "In progress" : "Pending"}
        </Text>
      </View>
      <DetailRow label="Assigned to" value={info?.assignedTo} />
      <DetailRow label="Assigned at" value={formatDate(info?.assignedAt)} />
      <DetailRow label="Started at" value={formatDate(info?.startedAt)} />
      <DetailRow label="Completed at" value={formatDate(info?.completedAt)} />
      <View style={styles.actions}>
        <Button small grow busy={assigning} label="Assign" onPress={() => onAssign(order, assign)} />
        <Button
          small
          grow
          busy={starting}
          label={info?.startedAt ? "Started" : "Start"}
          disabled={!!info?.startedAt}
          onPress={() => onAction(order, "start", stage)}
        />
        <Button
          small
          grow
          busy={completing}
          label={info?.completedAt ? "Completed" : "Complete"}
          disabled={!info?.startedAt || !!info?.completedAt}
          onPress={() => onAction(order, "complete", stage)}
        />
      </View>
    </View>
  );
});

/* ------------------------------------------------------------------ */
/* Virtualized list wrapper                                            */
/* ------------------------------------------------------------------ */

function DataList<T>({
  data,
  renderItem,
  keyExtractor,
  header,
  emptyComponent,
  loading,
  refreshing,
  onRefresh,
  bottomInset,
}: {
  data: T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  header: React.ReactElement;
  emptyComponent: React.ReactElement;
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  bottomInset: number;
}) {
  return (
    <FlatList
      data={loading ? [] : data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={THEME.plum} />
          </View>
        ) : (
          emptyComponent
        )
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME.plum} />}
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews={Platform.OS === "android"}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function AdminDashboardScreen() {
  const { token, signOut } = useStaffAuth();
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<Section>("today");
  const [todayDateKey, setTodayDateKey] = useState(getTodayDateKey);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("all");
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [assignmentTarget, setAssignmentTarget] = useState<{
    order: OrderRecord;
    stage: AssignStage;
    field: AssignField;
  } | null>(null);
  const [assignmentEmployees, setAssignmentEmployees] = useState<EmployeeRecord[]>([]);

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [employeeForm, setEmployeeForm] = useState(EMPTY_EMPLOYEE_FORM);

  const [scannerAgents, setScannerAgents] = useState<ScannerAgent[]>([]);
  const [scannerAgentsLoading, setScannerAgentsLoading] = useState(false);
  const [scannerAgentsError, setScannerAgentsError] = useState("");
  const [showCreateScannerAgent, setShowCreateScannerAgent] = useState(false);
  const [scannerAgentForm, setScannerAgentForm] = useState(EMPTY_SCANNER_AGENT_FORM);
  const [agentAssignments, setAgentAssignments] = useState<AgentBookingAssignment[]>([]);
  const [agentAssignmentError, setAgentAssignmentError] = useState("");
  const [assignmentBooking, setAssignmentBooking] = useState<ScannerBookingRecord | null>(null);
  const [trackingAssignment, setTrackingAssignment] = useState<AgentBookingAssignment | null>(null);

  const [clinics, setClinics] = useState<ClinicRecord[]>([]);

  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [scannerBookings, setScannerBookings] = useState<ScannerBookingRecord[]>([]);
  const [scannerBookingsLoading, setScannerBookingsLoading] = useState(false);
  const [scannerBookingsError, setScannerBookingsError] = useState("");
  const [scannerBookingsAuthMismatch, setScannerBookingsAuthMismatch] = useState(false);

  const handleAuthFailure = useCallback(async () => {
    await signOut();
    router.replace("/signin");
  }, [signOut]);

  /* ---------------- data loading ---------------- */

  const loadOrders = useCallback(
    async (refresh = false) => {
      if (!token) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await staffApi.getAdminOrders(token);
        setOrders(result.success ? result.orders : []);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load orders.");
        if (isUnauthorized(loadError)) await handleAuthFailure();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [handleAuthFailure, token],
  );

  const loadEmployees = useCallback(
    async (refresh = false) => {
      if (!token) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await staffApi.getEmployees(
          token,
          departmentFilter === "All" ? undefined : departmentFilter,
        );
        setEmployees(result.employees);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load employees.");
        if (isUnauthorized(loadError)) await handleAuthFailure();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [departmentFilter, handleAuthFailure, token],
  );

  const loadClinics = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      setClinics(await staffApi.getClinics());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load clinics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadDevices = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      setDevices(await staffApi.getDevices());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load scanners.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchScannerBookings = useCallback(
    async (refresh = false) => {
      if (!token) return;
      if (refresh) setRefreshing(true);
      else setScannerBookingsLoading(true);
      setScannerBookingsError("");
      setScannerBookingsAuthMismatch(false);

      try {
        const response = await staffApi.getAdminScannerBookings(token);
        setScannerBookings(response);
        setAgentAssignments((current) =>
          current.map((assignment) => {
            const booking = response.find(
              (item) =>
                (item.bookingId || item._id || "") === assignment.bookingId,
            );
            return booking
              ? {
                  ...assignment,
                  agentLatitude: booking.agentLatitude,
                  agentLongitude: booking.agentLongitude,
                  clinicLatitude:
                    booking.clinicLatitude ?? booking.latitude ?? assignment.clinicLatitude,
                  clinicLongitude:
                    booking.clinicLongitude ?? booking.longitude ?? assignment.clinicLongitude,
                  clinicAddress:
                    booking.clinicAddress || assignment.clinicAddress,
                }
              : assignment;
          }),
        );
      } catch (bookingError) {
        setScannerBookings([]);
        try {
          const localAssignments = await loadAssignments();
          setScannerBookings(
            localAssignments.map((assignment) => ({
              _id: assignment.bookingId,
              bookingId: assignment.bookingId,
              clinicName: assignment.clinicName,
              clinicAddress: assignment.clinicAddress,
              clinicLatitude: assignment.clinicLatitude,
              clinicLongitude: assignment.clinicLongitude,
              city: assignment.city,
              bookingDate: assignment.bookingDate,
              bookingTime: assignment.bookingTime,
              scannerId: assignment.scannerId,
              priority: assignment.priority,
              status: assignment.status,
            })),
          );
        } catch {
          setScannerBookings([]);
        }
        if (
          bookingError instanceof StaffApiError &&
          (bookingError.status === 401 || bookingError.status === 403)
        ) {
          setScannerBookingsAuthMismatch(true);
          setScannerBookingsError(
            "Scanner bookings use customer JWT middleware. This Admin token is not compatible with /api/bookings.",
          );
        } else {
          setScannerBookingsError(
            bookingError instanceof Error
              ? bookingError.message
              : "Unable to load scanner bookings.",
          );
        }
      } finally {
        setScannerBookingsLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  const fetchScannerAgents = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setScannerAgentsLoading(true);
    setScannerAgentsError("");
    try {
      setScannerAgents(await loadAgents());
    } catch (loadError) {
      setScannerAgentsError(
        loadError instanceof Error ? loadError.message : "Unable to load Scanner Agents.",
      );
    } finally {
      setScannerAgentsLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchAgentAssignments = useCallback(async () => {
    setAgentAssignmentError("");
    try {
      setAgentAssignments(await loadAssignments());
    } catch (loadError) {
      setAgentAssignmentError(
        loadError instanceof Error ? loadError.message : "Unable to load local assignments.",
      );
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (section === "today") {
        void loadOrders();
        void fetchScannerBookings();
        void fetchAgentAssignments();
        void fetchScannerAgents();
      }
      if (section === "orders") void loadOrders();
      if (section === "employees") void loadEmployees();
      if (section === "clinics") void loadClinics();
      if (section === "scanners") void loadDevices();
      if (section === "agents") void fetchScannerAgents();
      if (section === "bookings") {
        void fetchScannerBookings();
        void fetchAgentAssignments();
        void fetchScannerAgents();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [
    fetchAgentAssignments,
    fetchScannerAgents,
    fetchScannerBookings,
    loadClinics,
    loadDevices,
    loadEmployees,
    loadOrders,
    section,
  ]);

  const refreshAgentTracking = useCallback(async () => {
    try {
      const [nextAgents, nextAssignments] = await Promise.all([
        loadAgents(),
        loadAssignments(),
      ]);
      setScannerAgents(nextAgents);
      setAgentAssignments(nextAssignments);
      setScannerAgentsError("");
      setAgentAssignmentError("");
    } catch (trackingError) {
      const message =
        trackingError instanceof Error
          ? trackingError.message
          : "Unable to refresh Scanner Agent tracking.";
      setScannerAgentsError(message);
      setAgentAssignmentError(message);
    }
  }, []);

  useEffect(() => {
    if (section !== "agents" && section !== "bookings") return;
    const interval = setInterval(() => {
      void refreshAgentTracking();
    }, 8000);
    return () => clearInterval(interval);
  }, [refreshAgentTracking, section]);

  const refreshSection = useCallback(() => {
    setTodayDateKey(getTodayDateKey());
    if (section === "today") {
      void loadOrders(true);
      void fetchScannerBookings(true);
      void fetchAgentAssignments();
      void fetchScannerAgents(true);
    }
    if (section === "orders") void loadOrders(true);
    if (section === "employees") void loadEmployees(true);
    if (section === "clinics") void loadClinics(true);
    if (section === "scanners") void loadDevices(true);
    if (section === "bookings") void fetchScannerBookings(true);
    if (section === "agents") void fetchScannerAgents(true);
    if (section === "bookings") {
      void fetchAgentAssignments();
      void fetchScannerAgents();
    }
  }, [
    fetchAgentAssignments,
    fetchScannerAgents,
    fetchScannerBookings,
    loadClinics,
    loadDevices,
    loadEmployees,
    loadOrders,
    section,
  ]);

  useEffect(() => {
    const refreshTodayDate = () => {
      const nextDateKey = getTodayDateKey();
      setTodayDateKey((current) =>
        current === nextDateKey ? current : nextDateKey,
      );
    };

    const interval = setInterval(refreshTodayDate, 60_000);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        refreshTodayDate();
        if (section === "today") {
          void loadOrders(true);
          void fetchScannerBookings(true);
          void fetchAgentAssignments();
          void fetchScannerAgents(true);
        }
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [
    fetchAgentAssignments,
    fetchScannerAgents,
    fetchScannerBookings,
    loadOrders,
    section,
  ]);

  /* ---------------- derived data ---------------- */

  const visibleOrders = useMemo(() => {
    const query = deferredQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesSearch =
        !query ||
        order.orderId?.toLowerCase().includes(query) ||
        order.patientName?.toLowerCase().includes(query) ||
        order.name?.toLowerCase().includes(query) ||
        order.clinic?.toLowerCase().includes(query);
      const matchesStatus = statusFilter === "All" || order.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [orders, deferredQuery, statusFilter]);

  const todayOrders = orders.filter(
    (order) =>
      isTodayDate(order.createdAt, todayDateKey) ||
      (!order.createdAt && isTodayDate(order.deliveryDate, todayDateKey)) ||
      (!order.createdAt &&
        !order.deliveryDate &&
        isTodayDate(order.updatedAt, todayDateKey)),
  );

  const todayBookings = scannerBookings.filter((booking) =>
    isTodayDate(booking.bookingDate, todayDateKey),
  );

  const stats = useMemo(() => {
    let delivered = 0;
    for (const order of orders) if (order.status === "Delivered") delivered += 1;
    return [
      { label: "Total", value: orders.length },
      { label: "Production", value: orders.length - delivered },
      { label: "Delivered", value: delivered },
    ];
  }, [orders]);

  const sectionCounts = useMemo<Record<Section, number | null>>(
    () => ({
      today: todayOrders.length + todayBookings.length || null,
      orders: orders.length || null,
      employees: employees.length || null,
      clinics: clinics.length || null,
      scanners: devices.length || null,
      agents: scannerAgents.length || null,
      bookings: scannerBookings.length || null,
    }),
    [
      clinics.length,
      devices.length,
      employees.length,
      orders.length,
      scannerAgents.length,
      scannerBookings.length,
      todayOrders.length,
      todayBookings.length,
    ],
  );

  const sortedActivity = useMemo(() => {
    const list = selectedOrder?.production?.activity;
    if (!list?.length) return [];
    return [...list].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime(),
    );
  }, [selectedOrder]);

  /* ---------------- actions ---------------- */

  const openOrderDetail = useCallback(
    async (fallbackOrder: OrderRecord) => {
      setDetailTab("all");
      setSelectedOrder(fallbackOrder);
      if (!token || !fallbackOrder.orderId) return;

      setOrderDetailLoading(true);
      try {
        const result = await staffApi.getAdminOrder(token, fallbackOrder.orderId);
        if (result.success && result.order) {
          setSelectedOrder(result.order);
        }
      } catch (detailError) {
        if (isUnauthorized(detailError)) {
          await handleAuthFailure();
        }
      } finally {
        setOrderDetailLoading(false);
      }
    },
    [handleAuthFailure, token],
  );

  const updateOrderStatus = useCallback(
    async (order: OrderRecord, status: string) => {
      if (!token || !order.orderId) return;
      setBusyKey("status");
      try {
        const result = await staffApi.updateAdminOrder(token, order.orderId, { status });
        setSelectedOrder(result.order);
        setOrders((current) =>
          current.map((item) => (item.orderId === order.orderId ? result.order : item)),
        );
      } catch (updateError) {
        Alert.alert(
          "Status update failed",
          updateError instanceof Error ? updateError.message : "Unable to update status.",
        );
        if (isUnauthorized(updateError)) await handleAuthFailure();
      } finally {
        setBusyKey("");
      }
    },
    [handleAuthFailure, token],
  );

  const exportOrders = useCallback(async () => {
    const header = [
      "Order ID",
      "Patient",
      "Clinic",
      "Product",
      "Status",
      "Payment",
      "Production Stage",
    ];
    const rows = visibleOrders.map((order) => [
      order.orderId || order._id || "",
      order.patientName || "",
      order.clinic || "",
      order.product || "",
      order.status || "",
      order.paymentStatus || "",
      order.production?.currentStage || "",
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    await Share.share({ title: "Admin orders export", message: csv });
  }, [visibleOrders]);

  const createEmployee = async () => {
    if (!token) return;
    if (!employeeForm.name.trim() || !employeeForm.email.trim() || !employeeForm.password) {
      Alert.alert("Missing details", "Name, email, and password are required.");
      return;
    }
    setBusyKey("create-employee");
    try {
      await staffApi.createEmployee(token, {
        ...employeeForm,
        name: employeeForm.name.trim(),
        email: employeeForm.email.trim().toLowerCase(),
        phone: employeeForm.phone.trim(),
        department: employeeForm.role === "Employee" ? employeeForm.department : undefined,
      });
      setShowCreateEmployee(false);
      setEmployeeForm(EMPTY_EMPLOYEE_FORM);
      await loadEmployees();
    } catch (createError) {
      Alert.alert(
        "Employee creation failed",
        createError instanceof Error ? createError.message : "Unable to create employee.",
      );
      if (isUnauthorized(createError)) await handleAuthFailure();
    } finally {
      setBusyKey("");
    }
  };

  const createScannerAgent = async () => {
    setBusyKey("create-scanner-agent");
    try {
      await createAgent(scannerAgentForm);
      setShowCreateScannerAgent(false);
      setScannerAgentForm(EMPTY_SCANNER_AGENT_FORM);
      await fetchScannerAgents();
    } catch (createError) {
      Alert.alert(
        "Scanner Agent creation failed",
        createError instanceof Error ? createError.message : "Unable to create Scanner Agent.",
      );
    } finally {
      setBusyKey("");
    }
  };

  const toggleScannerAgent = useCallback(async (agent: ScannerAgent) => {
    setBusyKey(`agent-${agent.id}`);
    try {
      const updatedAgent = await toggleAgentStatus(agent.id);
      setScannerAgents((current) =>
        current.map((item) => (item.id === updatedAgent.id ? updatedAgent : item)),
      );
    } catch (toggleError) {
      Alert.alert(
        "Scanner Agent update failed",
        toggleError instanceof Error ? toggleError.message : "Unable to update Scanner Agent.",
      );
    } finally {
      setBusyKey("");
    }
  }, []);

  const cycleScannerAgentAvailability = useCallback(async (agent: ScannerAgent) => {
    const availability =
      agent.availability === "Available"
        ? "Busy"
        : agent.availability === "Busy"
          ? "Offline"
          : "Available";
    setBusyKey(`agent-${agent.id}`);
    try {
      const updatedAgent = await setAgentAvailability(agent.id, availability);
      setScannerAgents((current) =>
        current.map((item) => (item.id === updatedAgent.id ? updatedAgent : item)),
      );
    } catch (availabilityError) {
      Alert.alert(
        "Availability update failed",
        availabilityError instanceof Error
          ? availabilityError.message
          : "Unable to update availability.",
      );
    } finally {
      setBusyKey("");
    }
  }, []);

  const activeScannerAgents = useMemo(
    () => scannerAgents.filter((agent) => agent.status === "Active"),
    [scannerAgents],
  );

  const openAgentAssignment = useCallback((booking: ScannerBookingRecord) => {
    if (!getBookingId(booking)) {
      Alert.alert("Booking ID unavailable", "This booking cannot be assigned without an ID.");
      return;
    }
    setAssignmentBooking(booking);
  }, []);

  const submitAgentAssignment = useCallback(
    async (agent: ScannerAgent) => {
      if (!assignmentBooking) return;
      const bookingId = getBookingId(assignmentBooking);
      if (!bookingId) {
        Alert.alert("Booking ID unavailable", "This booking cannot be assigned without an ID.");
        return;
      }

      setBusyKey(`booking-agent-${bookingId}`);
      try {
        if (token) {
          try {
            await staffApi.assignScannerBooking(token, bookingId, {
              agentId: agent.id,
              agentName: agent.name,
              agentPhone: agent.phone,
            });
          } catch (backendError) {
            console.warn("Backend scanner assignment failed; keeping local assignment:", backendError);
          }
        }
        await assignBookingToAgent(
          {
            bookingId,
            clinicName: assignmentBooking.clinicName || "Clinic not provided",
            city: assignmentBooking.city || "",
            bookingDate: assignmentBooking.bookingDate || "",
            bookingTime: assignmentBooking.bookingTime || "",
            scannerId: assignmentBooking.scannerId || agent.assignedScannerId,
            priority: assignmentBooking.priority || "Normal",
            clinicLatitude:
              assignmentBooking.clinicLatitude ?? assignmentBooking.latitude,
            clinicLongitude:
              assignmentBooking.clinicLongitude ?? assignmentBooking.longitude,
            clinicAddress: assignmentBooking.clinicAddress || "",
          },
          agent,
        );
        await fetchAgentAssignments();
        setAssignmentBooking(null);
      } catch (assignError) {
        Alert.alert(
          "Assignment failed",
          assignError instanceof Error ? assignError.message : "Unable to assign this booking.",
        );
      } finally {
        setBusyKey("");
      }
    },
    [assignmentBooking, fetchAgentAssignments, token],
  );

  const openTrackingRoute = useCallback(async (assignment: AgentBookingAssignment) => {
    const hasCoordinates =
      typeof assignment.clinicLatitude === "number" &&
      typeof assignment.clinicLongitude === "number";
    const destination = hasCoordinates
      ? `${assignment.clinicLatitude},${assignment.clinicLongitude}`
      : `${assignment.clinicName} ${assignment.city}`.trim();
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    try {
      await Linking.openURL(url);
    } catch (routeError) {
      Alert.alert(
        "Route unavailable",
        routeError instanceof Error
          ? routeError.message
          : "Unable to open the route in Google Maps.",
      );
    }
  }, []);

  const openTrackingAssignment = useCallback((assignment: AgentBookingAssignment) => {
    setTrackingAssignment(assignment);
  }, []);

  const addTestBooking = useCallback(() => {
    const now = new Date();
    const booking: ScannerBookingRecord = {
      bookingId: `LOCAL-TEST-${Date.now()}`,
      clinicName: "Local Test Clinic",
      city: "Test City",
      bookingDate: now.toISOString().slice(0, 10),
      bookingTime: now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      scannerId: devices[0]?.deviceId || "TEST-SCANNER",
      priority: "Normal",
      status: "Pending",
    };
    setScannerBookings((current) => [booking, ...current]);
  }, [devices]);

  const toggleEmployee = useCallback(
    (employee: EmployeeRecord) => {
      if (!token) return;
      Alert.alert(
        "Change employee status?",
        `${employee.name} will become ${employee.status === "Active" ? "Inactive" : "Active"}.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Confirm",
            onPress: async () => {
              setBusyKey(`emp-${employee._id}`);
              try {
                await staffApi.toggleEmployee(token, employee._id);
                await loadEmployees();
              } catch (toggleError) {
                Alert.alert(
                  "Toggle failed",
                  toggleError instanceof Error ? toggleError.message : "Unable to update.",
                );
                if (isUnauthorized(toggleError)) await handleAuthFailure();
              } finally {
                setBusyKey("");
              }
            },
          },
        ],
      );
    },
    [handleAuthFailure, loadEmployees, token],
  );

  const deleteEmployee = useCallback(
    (employee: EmployeeRecord) => {
      if (!token) return;
      Alert.alert("Delete employee?", `This permanently removes ${employee.name}.`, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setBusyKey(`emp-${employee._id}`);
            try {
              await staffApi.deleteEmployee(token, employee._id);
              await loadEmployees();
            } catch (deleteError) {
              Alert.alert(
                "Delete failed",
                deleteError instanceof Error ? deleteError.message : "Unable to delete.",
              );
              if (isUnauthorized(deleteError)) await handleAuthFailure();
            } finally {
              setBusyKey("");
            }
          },
        },
      ]);
    },
    [handleAuthFailure, loadEmployees, token],
  );

  const confirmClinicAction = useCallback(
    (title: string, message: string, key: string, action: () => Promise<void>) => {
      Alert.alert(
        title,
        `${message}\n\nWarning: clinic routes currently have no backend authentication middleware.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Confirm",
            style: "destructive",
            onPress: async () => {
              setBusyKey(key);
              try {
                await action();
              } finally {
                setBusyKey("");
              }
            },
          },
        ],
      );
    },
    [],
  );

  const approveClinic = useCallback(
    (clinic: ClinicRecord) => {
      confirmClinicAction(
        "Approve clinic?",
        `Approve ${clinic.name || "this clinic"}?`,
        `clinic-${clinic._id}`,
        async () => {
          await staffApi.approveClinic(clinic._id);
          await loadClinics();
        },
      );
    },
    [confirmClinicAction, loadClinics],
  );

  const rejectClinic = useCallback(
    (clinic: ClinicRecord) => {
      confirmClinicAction(
        "Reject clinic?",
        `Permanently delete ${clinic.name || "this clinic"}?`,
        `clinic-${clinic._id}`,
        async () => {
          await staffApi.rejectClinic(clinic._id);
          await loadClinics();
        },
      );
    },
    [confirmClinicAction, loadClinics],
  );

  const updateClinicCoordinates = useCallback(
    (clinic: ClinicRecord, lat: string, lng: string) => {
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        Alert.alert("Invalid coordinates", "Enter numeric latitude and longitude.");
        return;
      }
      confirmClinicAction(
        "Update coordinates?",
        "Update this clinic location?",
        `clinic-${clinic._id}`,
        async () => {
          await staffApi.updateClinicLocation(clinic._id, latitude, longitude);
          await loadClinics();
        },
      );
    },
    [confirmClinicAction, loadClinics],
  );

  const stageAction = useCallback(
    async (order: OrderRecord, action: "start" | "complete" | "delivered", stage?: Stage) => {
      if (!token || !order.orderId) return;
      const key = action === "delivered" ? "delivered" : `stage-${stage}-${action}`;
      setBusyKey(key);
      try {
        const result =
          action === "delivered"
            ? await staffApi.markDelivered(token, order.orderId)
            : action === "start"
              ? await staffApi.startStage(token, order.orderId, stage!)
              : await staffApi.completeStage(token, order.orderId, stage!);
        setSelectedOrder(result.order);
        setOrders((current) =>
          current.map((item) => (item.orderId === order.orderId ? result.order : item)),
        );
      } catch (actionError) {
        Alert.alert(
          "Stage action failed",
          actionError instanceof Error ? actionError.message : "Unable to update stage.",
        );
        if (isUnauthorized(actionError)) await handleAuthFailure();
      } finally {
        setBusyKey("");
      }
    },
    [handleAuthFailure, token],
  );

  const assignStage = useCallback(
    async (order: OrderRecord, stage: AssignStage) => {
      setAssignmentTarget({ order, stage, field: ASSIGN_FIELD[stage] });
      if (!token) return;
      setBusyKey(`assign-${stage}`);
      try {
        const result = await staffApi.getEmployees(token, ASSIGN_DEPARTMENT[stage]);
        setAssignmentEmployees(result.employees);
      } catch (loadError) {
        setAssignmentEmployees([]);
        Alert.alert(
          "Employees unavailable",
          loadError instanceof Error ? loadError.message : "Unable to load employees.",
        );
        if (isUnauthorized(loadError)) await handleAuthFailure();
      } finally {
        setBusyKey("");
      }
    },
    [handleAuthFailure, token],
  );

  const submitAssignment = async (employeeName: string) => {
    if (!token || !assignmentTarget?.order.orderId) return;
    setBusyKey("submit-assign");
    try {
      const result = await staffApi.assignStage(
        token,
        assignmentTarget.order.orderId,
        assignmentTarget.stage,
        assignmentTarget.field,
        employeeName,
      );
      setSelectedOrder(result.order);
      setOrders((current) =>
        current.map((item) =>
          item.orderId === assignmentTarget.order.orderId ? result.order : item,
        ),
      );
      setAssignmentTarget(null);
    } catch (assignError) {
      Alert.alert(
        "Assignment failed",
        assignError instanceof Error ? assignError.message : "Unable to assign.",
      );
      if (isUnauthorized(assignError)) await handleAuthFailure();
    } finally {
      setBusyKey("");
    }
  };

  /* ---------------- stable handlers ---------------- */

  const closeOrder = useCallback(() => setSelectedOrder(null), []);
  const closeAssignment = useCallback(() => setAssignmentTarget(null), []);
  const closeCreate = useCallback(() => setShowCreateEmployee(false), []);
  const openCreate = useCallback(() => setShowCreateEmployee(true), []);
  const clearOrderFilters = useCallback(() => {
    setSearchQuery("");
    setStatusFilter("All");
  }, []);
  const onStageAction = useCallback(
    (order: OrderRecord, action: "start" | "complete", stage: Stage) =>
      void stageAction(order, action, stage),
    [stageAction],
  );
  const onAssignPress = useCallback(
    (order: OrderRecord, stage: AssignStage) => void assignStage(order, stage),
    [assignStage],
  );
  const onStatusSelect = useCallback(
    (status: string) => {
      if (selectedOrder) void updateOrderStatus(selectedOrder, status);
    },
    [selectedOrder, updateOrderStatus],
  );

  /* ---------------- list headers ---------------- */

  const errorBlock = error ? (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{error}</Text>
      {error.toLowerCase().includes("token") || error.toLowerCase().includes("permission") ? (
        <Button label="Sign Out & Re-authenticate" onPress={() => void handleAuthFailure()} />
      ) : null}
    </View>
  ) : null;

  const ordersHeader = (
    <>
      <View style={styles.statsRow}>
        {stats.map((item) => (
          <View key={item.label} style={styles.statCard}>
            <Text style={styles.statValue}>{String(item.value)}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search order, patient, doctor, or clinic"
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery ? (
          <Pressable hitSlop={10} style={styles.searchClear} onPress={() => setSearchQuery("")}>
            <Text style={styles.searchClearText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      <ChipRow items={STATUS_FILTERS} selected={statusFilter} onSelect={setStatusFilter} />

      <View style={styles.listMeta}>
        <Text style={styles.listMetaText}>
          {visibleOrders.length} {visibleOrders.length === 1 ? "order" : "orders"}
        </Text>
        <Pressable
          style={styles.exportButton}
          onPress={() => void exportOrders()}
          android_ripple={{ color: "rgba(58,20,92,0.12)" }}
        >
          <Text style={styles.exportText}>Share CSV Export</Text>
        </Pressable>
      </View>
      {errorBlock}
    </>
  );

  const ordersEmpty = (
    <View style={styles.emptyWrap}>
      <Text style={styles.emptyText}>No orders match the filters.</Text>
      {searchQuery.trim() || statusFilter !== "All" ? (
        <Button small label="Clear Filters" onPress={clearOrderFilters} />
      ) : null}
    </View>
  );

  const employeesHeader = (
    <>
      <Button label="Create Employee" onPress={openCreate} />
      <ChipRow items={DEPARTMENTS} selected={departmentFilter} onSelect={setDepartmentFilter} />
      {errorBlock}
    </>
  );

  const clinicsHeader = (
    <>
      <View style={styles.warningBox}>
        <Text style={styles.warningText}>
          Security warning: clinic list and mutation routes currently lack backend authentication middleware.
        </Text>
      </View>
      {errorBlock}
    </>
  );

  const scannersHeader = errorBlock ? <>{errorBlock}</> : <View />;

  const agentsHeader = (
    <>
      <Button
        label="Create Scanner Agent"
        variant="gold"
        onPress={() => setShowCreateScannerAgent(true)}
      />
      {scannerAgentsError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{scannerAgentsError}</Text>
        </View>
      ) : null}
    </>
  );

  const bookingsHeader = (
    <>
      <View style={styles.warningBox}>
        <Text style={styles.modalSectionTitle}>Scanner Bookings</Text>
        <Text style={styles.warningText}>
          /api/bookings is customer-scoped and uses customer JWT middleware. An Admin token may
          receive 401/403 until a backend Admin bookings route exists.
        </Text>
      </View>

      {__DEV__ && scannerBookingsAuthMismatch ? (
        <Button
          small
          variant="gold"
          label="+ Add Test Booking"
          onPress={addTestBooking}
        />
      ) : null}

      {agentAssignmentError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{agentAssignmentError}</Text>
        </View>
      ) : null}

      {scannerBookingsError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{scannerBookingsError}</Text>
          {scannerBookingsAuthMismatch ? (
            <Text style={styles.cardText}>
              No booking data is shown because the Admin JWT does not match customer booking
              authorization.
            </Text>
          ) : null}
          <Button label="Retry" onPress={() => void fetchScannerBookings(true)} />
        </View>
      ) : null}
    </>
  );

  /* ---------------- row renderers ---------------- */

  const renderOrder = useCallback<ListRenderItem<OrderRecord>>(
    ({ item }) => <OrderCard order={item} onPress={openOrderDetail} />,
    [openOrderDetail],
  );
  const renderEmployee = useCallback<ListRenderItem<EmployeeRecord>>(
    ({ item }) => (
      <EmployeeCard
        employee={item}
        busy={busyKey === `emp-${item._id}`}
        onToggle={toggleEmployee}
        onDelete={deleteEmployee}
      />
    ),
    [busyKey, deleteEmployee, toggleEmployee],
  );
  const renderClinic = useCallback<ListRenderItem<ClinicRecord>>(
    ({ item }) => (
      <ClinicCard
        clinic={item}
        busy={busyKey === `clinic-${item._id}`}
        onApprove={approveClinic}
        onReject={rejectClinic}
        onUpdateCoordinates={updateClinicCoordinates}
      />
    ),
    [approveClinic, busyKey, rejectClinic, updateClinicCoordinates],
  );
  const renderDevice = useCallback<ListRenderItem<DeviceRecord>>(
    ({ item }) => (
      <DeviceCard
        device={item}
        online={
          !!item.lastSeen &&
          Date.now() - new Date(item.lastSeen).getTime() < 120000
        }
      />
    ),
    [],
  );
  const renderScannerAgent = useCallback<ListRenderItem<ScannerAgent>>(
    ({ item }) => {
      const currentAssignment = agentAssignments.find(
        (assignment) =>
          assignment.assignedAgentId === item.id &&
          assignment.status !== "Completed",
      );
      return (
        <ScannerAgentCard
          agent={item}
          assignment={currentAssignment}
          busy={busyKey === `agent-${item.id}`}
          onToggleStatus={toggleScannerAgent}
          onSetAvailability={cycleScannerAgentAvailability}
        />
      );
    },
    [agentAssignments, busyKey, cycleScannerAgentAvailability, toggleScannerAgent],
  );
  const renderBooking = useCallback<ListRenderItem<ScannerBookingRecord>>(
    ({ item }) => {
      const assignment = agentAssignments.find(
        (itemAssignment) => itemAssignment.bookingId === getBookingId(item),
      );
      const agent = assignment
        ? scannerAgents.find((itemAgent) => itemAgent.id === assignment.assignedAgentId)
        : undefined;
      return (
        <BookingCard
          booking={item}
          assignment={assignment}
          agent={agent}
          onAssignAgent={openAgentAssignment}
          onTrackLocation={openTrackingAssignment}
        />
      );
    },
    [agentAssignments, openAgentAssignment, openTrackingAssignment, scannerAgents],
  );

  const trackedAgent = trackingAssignment
    ? scannerAgents.find((agent) => agent.id === trackingAssignment.assignedAgentId)
    : undefined;
  const trackingDistance = trackingAssignment
    ? getRemainingDistance(trackedAgent, trackingAssignment)
    : null;

  /* ---------------- render ---------------- */

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View style={styles.headerIdentity}>
          <AppLogo size={36} />
          <Text style={styles.title} numberOfLines={1}>
            Admin Workspace
          </Text>
        </View>
      </View>

      <View style={styles.sectionBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sectionRow}
          style={styles.sectionScroll}
        >
          {SECTIONS.map((item) => {
            const active = section === item.key;
            const count = sectionCounts[item.key];
            return (
              <Pressable
                key={item.key}
                style={[styles.sectionChip, active ? styles.sectionActive : styles.sectionInactive]}
                onPress={() => setSection(item.key)}
                android_ripple={{ color: "rgba(58,20,92,0.12)" }}
              >
                <View style={styles.sectionChipContent}>
                  <Text
                    numberOfLines={1}
                    style={[styles.sectionText, active ? styles.sectionTextActive : styles.sectionTextInactive]}
                  >
                    {item.label}
                  </Text>
                  {item.key === "today" && typeof count === "number" ? (
                    <View style={styles.todayCountBadge}>
                      <Text style={styles.todayCountText}>{count}</Text>
                    </View>
                  ) : typeof count === "number" ? (
                    <Text style={styles.sectionCountText}>({count})</Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.flex}>
        {section === "today" ? (
          <ScrollView
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refreshSection}
                tintColor={THEME.plum}
              />
            }
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]}
            keyboardShouldPersistTaps="handled"
          >
            {todayOrders.length === 0 && todayBookings.length === 0 ? (
              <View style={styles.todayEmpty}>
                <Text style={styles.todayEmptyTitle}>Today</Text>
                <Text style={styles.emptyText}>
                  No orders or bookings for today yet
                </Text>
              </View>
            ) : (
              <>
                {todayOrders.length > 0 ? (
                  <View style={styles.todaySection}>
                    <Text style={styles.todaySectionTitle}>
                      Today&apos;s Orders
                    </Text>
                    {todayOrders.map((order) => (
                      <OrderCard
                        key={order.orderId || order._id}
                        order={order}
                        onPress={openOrderDetail}
                        highlightToday
                      />
                    ))}
                  </View>
                ) : null}

                {todayBookings.length > 0 ? (
                  <View style={styles.todaySection}>
                    <Text style={styles.todaySectionTitle}>
                      Today&apos;s Scanner Bookings
                    </Text>
                    {todayBookings.map((booking) => {
                      const bookingId = getBookingId(booking);
                      const assignment = agentAssignments.find(
                        (item) => item.bookingId === bookingId,
                      );
                      const agent = assignment
                        ? scannerAgents.find(
                            (item) => item.id === assignment.assignedAgentId,
                          )
                        : undefined;
                      return (
                        <BookingCard
                          key={bookingId || booking._id}
                          booking={booking}
                          assignment={assignment}
                          agent={agent}
                          onAssignAgent={openAgentAssignment}
                          onTrackLocation={openTrackingAssignment}
                          highlightToday
                        />
                      );
                    })}
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        ) : null}

        {section === "orders" ? (
          <DataList
            data={visibleOrders}
            renderItem={renderOrder}
            keyExtractor={(item, index) => item.orderId || item._id || String(index)}
            header={ordersHeader}
            emptyComponent={ordersEmpty}
            loading={loading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}

        {section === "employees" ? (
          <DataList
            data={employees}
            renderItem={renderEmployee}
            keyExtractor={(item) => item._id}
            header={employeesHeader}
            emptyComponent={<Text style={styles.emptyText}>No active employees in this department.</Text>}
            loading={loading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}

        {section === "clinics" ? (
          <DataList
            data={clinics}
            renderItem={renderClinic}
            keyExtractor={(item) => item._id}
            header={clinicsHeader}
            emptyComponent={<Text style={styles.emptyText}>No clinics found.</Text>}
            loading={loading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}

        {section === "scanners" ? (
          <DataList
            data={devices}
            renderItem={renderDevice}
            keyExtractor={(item) => item.deviceId}
            header={scannersHeader}
            emptyComponent={<Text style={styles.emptyText}>No scanners found.</Text>}
            loading={loading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}

        {section === "agents" ? (
          <DataList
            data={scannerAgents}
            renderItem={renderScannerAgent}
            keyExtractor={(item) => item.id}
            header={agentsHeader}
            emptyComponent={<Text style={styles.emptyText}>No Scanner Agents created yet.</Text>}
            loading={scannerAgentsLoading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}

        {section === "bookings" ? (
          <DataList
            data={scannerBookings}
            renderItem={renderBooking}
            keyExtractor={(item, index) => item._id || item.bookingId || String(index)}
            header={bookingsHeader}
            emptyComponent={<Text style={styles.emptyText}>No scanner bookings returned.</Text>}
            loading={scannerBookingsLoading}
            refreshing={refreshing}
            onRefresh={refreshSection}
            bottomInset={insets.bottom}
          />
        ) : null}
      </View>

      {/* Order detail */}
      <BottomSheet
        visible={!!selectedOrder}
        title={selectedOrder ? String(selectedOrder.orderId || selectedOrder._id) : ""}
        onClose={closeOrder}
      >
        {selectedOrder ? (
          <>
            {orderDetailLoading ? (
              <View style={styles.inlineLoading}>
                <ActivityIndicator color={THEME.plum} />
                <Text style={styles.inlineLoadingText}>Refreshing order details...</Text>
              </View>
            ) : null}

            <View style={styles.summaryCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.summaryTitle} numberOfLines={1}>
                  {selectedOrder.patientName || "Patient"}
                </Text>
                <StatusBadge status={selectedOrder.status} />
              </View>
              <Text style={styles.cardText} numberOfLines={1}>
                {selectedOrder.product || "Product"} · {selectedOrder.clinic || "Clinic not provided"}
              </Text>
              <View style={styles.cardFooter}>
                <StagePill stage={selectedOrder.production?.currentStage || "Received"} />
                <ProgressBar
                  {...progressOf(selectedOrder)}
                  fillColor={statusTone(selectedOrder.production?.currentStage || "Received").fg}
                />
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.detailTabsRow}
              keyboardShouldPersistTaps="handled"
            >
              {DETAIL_TABS.map((tab) => (
                <Chip
                  key={tab.key}
                  label={tab.label}
                  active={detailTab === tab.key}
                  onSelect={() => setDetailTab(tab.key)}
                />
              ))}
            </ScrollView>

            {detailTab === "all" || detailTab === "details" ? (
              <>
                <DetailSection title="Header & Status">
                  <DetailRow label="Order ID" value={selectedOrder.orderId || selectedOrder._id} />
                  <DetailRow label="Status" value={selectedOrder.status} />
                  <DetailRow label="Production stage" value={selectedOrder.production?.currentStage} />
                  <DetailRow label="Created" value={formatDate(selectedOrder.createdAt)} />
                  <DetailRow label="Updated" value={formatDate(selectedOrder.updatedAt)} />
                  <DetailRow label="Delivery date" value={formatDate(selectedOrder.deliveryDate)} />
                  <DetailRow
                    label="Delivered at"
                    value={formatDate(
                      selectedOrder.deliveredAt || selectedOrder.production?.delivery?.deliveredAt,
                    )}
                  />
                </DetailSection>

                <DetailSection title="Doctor & Clinic">
                  <DetailRow label="Doctor name" value={selectedOrder.name} />
                  <DetailRow label="Phone" value={selectedOrder.phone} />
                  <DetailRow label="Clinic" value={selectedOrder.clinic} />
                  <DetailRow label="Branch" value={selectedOrder.branch} />
                  <DetailRow label="Clinic email" value={selectedOrder.clinicEmail} />
                  <DetailRow label="Clinic WhatsApp" value={selectedOrder.clinicWhatsapp} />
                </DetailSection>

                <DetailSection title="Patient & Case Specifications">
                  <DetailRow label="Patient name" value={selectedOrder.patientName} />
                  <DetailRow label="Patient age" value={selectedOrder.patientAge} />
                  <DetailRow label="Product" value={selectedOrder.product} />
                  <DetailRow label="Shade" value={selectedOrder.shade} />
                  <DetailRow label="Selected teeth" value={selectedOrder.selectedTeeth} />
                  <DetailRow label="Quantity" value={selectedOrder.quantity} />
                  <DetailRow label="Designer" value={selectedOrder.designer} />
                  <DetailRow label="Notes" value={selectedOrder.notes} />
                  <DetailRow label="Remarks" value={selectedOrder.remarks} />
                </DetailSection>
              </>
            ) : null}

            {detailTab === "all" || detailTab === "payment" ? (
              <DetailSection title="Payment Details">
                <DetailRow label="Amount" value={selectedOrder.amount} />
                <DetailRow label="Payment mode" value={selectedOrder.paymentMode} />
                <DetailRow label="Payment status" value={selectedOrder.paymentStatus} />
                <DetailRow label="Razorpay order ID" value={selectedOrder.paymentDetails?.razorpayOrderId} />
                <DetailRow label="Razorpay payment ID" value={selectedOrder.paymentDetails?.razorpayPaymentId} />
                <DetailRow label="Razorpay signature" value={selectedOrder.paymentDetails?.razorpaySignature} />
                <DetailRow label="Paid at" value={formatDate(selectedOrder.paymentDetails?.paidAt)} />
                <DetailRow label="Refunded at" value={formatDate(selectedOrder.paymentDetails?.refundedAt)} />
                <DetailRow label="Refund ID" value={selectedOrder.paymentDetails?.refundId} />
                <DetailRow label="Payment method" value={selectedOrder.paymentDetails?.paymentMethod} />
              </DetailSection>
            ) : null}

            {detailTab === "all" || detailTab === "stages" ? (
              <>
                <DetailSection title="Update Status">
                  <View style={styles.wrapRow}>
                    {ORDER_STATUSES.map((status) => (
                      <Chip
                        key={status}
                        label={status}
                        active={selectedOrder.status === status}
                        disabled={busyKey === "status"}
                        onSelect={onStatusSelect}
                      />
                    ))}
                  </View>
                </DetailSection>

                <DetailSection title="Production Stages Timeline">
                  {STAGE_LIST.map((item) => (
                    <StageCard
                      key={item.label}
                      order={selectedOrder}
                      label={item.label}
                      stage={item.stage}
                      assign={item.assign}
                      busyPrefix={busyKey}
                      onAssign={onAssignPress}
                      onAction={onStageAction}
                    />
                  ))}

                  <View style={styles.stageCard}>
                    <Text style={styles.stageCardTitle}>Delivery</Text>
                    <DetailRow
                      label="Delivered at"
                      value={formatDate(
                        selectedOrder.production?.delivery?.deliveredAt || selectedOrder.deliveredAt,
                      )}
                    />
                    <Button
                      label="Mark Delivered"
                      busy={busyKey === "delivered"}
                      disabled={!selectedOrder.production?.dispatch?.completedAt}
                      onPress={() => void stageAction(selectedOrder, "delivered")}
                    />
                  </View>
                </DetailSection>
              </>
            ) : null}

            {detailTab === "all" || detailTab === "activity" ? (
              <DetailSection title="Activity Log">
                {sortedActivity.length ? (
                  sortedActivity.map((item, index) => (
                    <View key={`${index}-${item.createdAt || ""}`} style={styles.activityRow}>
                      <Text style={styles.activityTitle}>
                        {detailValue(item.stage)} · {detailValue(item.action)}
                      </Text>
                      <DetailRow label="User" value={item.user} />
                      <DetailRow label="Note" value={item.note} />
                      <DetailRow label="Created" value={formatDate(item.createdAt)} />
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>No activity recorded.</Text>
                )}
              </DetailSection>
            ) : null}
          </>
        ) : null}
      </BottomSheet>

      {/* Assignment */}
      <BottomSheet
        visible={!!assignmentTarget}
        title={`Assign ${assignmentTarget?.stage ?? ""}`}
        onClose={closeAssignment}
      >
        {assignmentEmployees.map((employee) => (
          <Pressable
            key={employee._id}
            style={styles.pickRow}
            onPress={() => void submitAssignment(employee.name)}
            android_ripple={{ color: "rgba(58,20,92,0.08)" }}
          >
            <Avatar name={employee.name} />
            <Text style={styles.pickName} numberOfLines={1}>
              {employee.name}
            </Text>
          </Pressable>
        ))}
        {assignmentEmployees.length === 0 ? (
          <Text style={styles.emptyText}>No active employees found for this department.</Text>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={!!assignmentBooking}
        title="Assign Scanner Agent"
        onClose={() => setAssignmentBooking(null)}
      >
        {assignmentBooking ? (
          <Text style={styles.cardText}>
            {assignmentBooking.clinicName || "Clinic not provided"} ·{" "}
            {assignmentBooking.bookingDate || "Date not provided"}
          </Text>
        ) : null}
        {activeScannerAgents.map((agent) => (
          <Pressable
            key={agent.id}
            style={[
              styles.pickRow,
              agent.availability !== "Available" && styles.disabled,
            ]}
            disabled={
              agent.availability !== "Available" ||
              busyKey.startsWith("booking-agent-")
            }
            onPress={() => void submitAgentAssignment(agent)}
            android_ripple={{ color: "rgba(58,20,92,0.08)" }}
          >
            <Avatar name={agent.name} />
            <View style={styles.flex}>
              <Text style={styles.pickName} numberOfLines={1}>
                {agent.name}
              </Text>
              <Text style={styles.cardTextTight}>
                {agent.availability} · Scanner {agent.assignedScannerId}
              </Text>
            </View>
          </Pressable>
        ))}
        {activeScannerAgents.length === 0 ? (
          <Text style={styles.emptyText}>No active Scanner Agents found.</Text>
        ) : null}
        {activeScannerAgents.length > 0 &&
        !activeScannerAgents.some((agent) => agent.availability === "Available") ? (
          <Text style={styles.emptyText}>No active agents are currently available.</Text>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={!!trackingAssignment}
        title="Track Scanner Agent"
        onClose={() => setTrackingAssignment(null)}
      >
        {trackingAssignment ? (
          <>
            <Text style={styles.cardText}>
              {trackingAssignment.clinicName} · {trackingAssignment.status}
            </Text>
            <DetailSection title="Agent movement">
              <DetailRow
                label="Agent"
                value={trackedAgent?.name || trackingAssignment.assignedAgentName}
              />
              <DetailRow label="GPS status" value={getAgentGpsStatus(trackedAgent)} />
              <DetailRow
                label="Last updated"
                value={formatGpsUpdatedAt(trackedAgent?.lastLocation?.updatedAt)}
              />
              <DetailRow
                label="Agent coordinates"
                value={
                  trackedAgent?.lastLocation
                    ? `${trackedAgent.lastLocation.latitude.toFixed(6)}, ${trackedAgent.lastLocation.longitude.toFixed(6)}`
                    : "No GPS coordinates available"
                }
              />
            </DetailSection>
            <DetailSection title="Clinic destination">
              <DetailRow label="Address" value={trackingAssignment.clinicAddress || trackingAssignment.city} />
              <DetailRow
                label="Clinic coordinates"
                value={
                  typeof trackingAssignment.clinicLatitude === "number" &&
                  typeof trackingAssignment.clinicLongitude === "number"
                    ? `${trackingAssignment.clinicLatitude.toFixed(6)}, ${trackingAssignment.clinicLongitude.toFixed(6)}`
                    : "Not provided"
                }
              />
              <DetailRow
                label="Remaining distance"
                value={trackingDistance === null ? "Unavailable" : `${trackingDistance.toFixed(1)} km`}
              />
              <DetailRow
                label="Estimated ETA"
                value={trackingDistance === null ? "Unavailable" : `~${estimateEtaMinutes(trackingDistance)} min`}
              />
            </DetailSection>
            <Button
              variant="gold"
              label="Open Route in Maps"
              onPress={() => void openTrackingRoute(trackingAssignment)}
            />
          </>
        ) : null}
      </BottomSheet>

      {/* Create employee */}
      <BottomSheet visible={showCreateEmployee} title="Create Employee" onClose={closeCreate} keyboard>
        <TextInput
          value={employeeForm.name}
          onChangeText={(name) => setEmployeeForm((current) => ({ ...current, name }))}
          placeholder="Name"
          placeholderTextColor="#94A3B8"
          style={styles.modalInput}
        />
        <TextInput
          value={employeeForm.email}
          onChangeText={(email) => setEmployeeForm((current) => ({ ...current, email }))}
          placeholder="Email"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          style={styles.modalInput}
        />
        <TextInput
          value={employeeForm.phone}
          onChangeText={(phone) => setEmployeeForm((current) => ({ ...current, phone }))}
          placeholder="Phone"
          placeholderTextColor="#94A3B8"
          keyboardType="phone-pad"
          style={styles.modalInput}
        />
        <TextInput
          value={employeeForm.password}
          onChangeText={(password) => setEmployeeForm((current) => ({ ...current, password }))}
          placeholder="Password"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          secureTextEntry
          style={styles.modalInput}
        />
        <View style={styles.wrapRow}>
          {(["Employee", "Admin"] as const).map((role) => (
            <Chip
              key={role}
              label={role}
              active={employeeForm.role === role}
              onSelect={() => setEmployeeForm((current) => ({ ...current, role }))}
            />
          ))}
        </View>
        {employeeForm.role === "Employee" ? (
          <View style={[styles.wrapRow, { marginTop: 8 }]}>
            {EMPLOYEE_DEPARTMENTS.map((department) => (
              <Chip
                key={department}
                label={department}
                active={employeeForm.department === department}
                onSelect={(value) => setEmployeeForm((current) => ({ ...current, department: value }))}
              />
            ))}
          </View>
        ) : null}
        <Button
          label="Create Employee"
          busy={busyKey === "create-employee"}
          onPress={() => void createEmployee()}
        />
      </BottomSheet>

      <BottomSheet
        visible={showCreateScannerAgent}
        title="Create Scanner Agent"
        onClose={() => setShowCreateScannerAgent(false)}
        keyboard
      >
        <TextInput
          value={scannerAgentForm.name}
          onChangeText={(name) => setScannerAgentForm((current) => ({ ...current, name }))}
          placeholder="Name"
          placeholderTextColor="#94A3B8"
          autoCapitalize="words"
          style={styles.modalInput}
        />
        <TextInput
          value={scannerAgentForm.email}
          onChangeText={(email) => setScannerAgentForm((current) => ({ ...current, email }))}
          placeholder="Email"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          style={styles.modalInput}
        />
        <TextInput
          value={scannerAgentForm.phone}
          onChangeText={(phone) => setScannerAgentForm((current) => ({ ...current, phone }))}
          placeholder="Phone"
          placeholderTextColor="#94A3B8"
          keyboardType="phone-pad"
          style={styles.modalInput}
        />
        <TextInput
          value={scannerAgentForm.password}
          onChangeText={(password) => setScannerAgentForm((current) => ({ ...current, password }))}
          placeholder="Password"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          autoCapitalize="none"
          style={styles.modalInput}
        />
        <TextInput
          value={scannerAgentForm.city}
          onChangeText={(city) => setScannerAgentForm((current) => ({ ...current, city }))}
          placeholder="City"
          placeholderTextColor="#94A3B8"
          autoCapitalize="words"
          style={styles.modalInput}
        />
        <TextInput
          value={scannerAgentForm.assignedScannerId}
          onChangeText={(assignedScannerId) =>
            setScannerAgentForm((current) => ({ ...current, assignedScannerId }))
          }
          placeholder="Assigned scanner ID"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          style={styles.modalInput}
        />
        <Button
          label="Create Scanner Agent"
          busy={busyKey === "create-scanner-agent"}
          onPress={() => void createScannerAgent()}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flex: 1 },
  disabled: { opacity: 0.45 },

  safe: { flex: 1, backgroundColor: THEME.canvas },
  header: { minHeight: 48, paddingHorizontal: 18, paddingTop: 4, justifyContent: "center" },
  headerIdentity: { flexDirection: "row", alignItems: "center" },
  title: { color: THEME.plumDeep, fontSize: 23, fontWeight: "800", letterSpacing: -0.3, marginLeft: 10 },

  sectionBar: {
    flexShrink: 0,
    backgroundColor: THEME.canvas,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  sectionScroll: { flexGrow: 0 },
  sectionRow: { paddingHorizontal: 14, paddingVertical: 8, alignItems: "center" },
  sectionChip: {
    minHeight: 38,
    minWidth: 72,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    paddingHorizontal: 12,
  },
  sectionActive: { backgroundColor: THEME.plum, borderWidth: 1, borderColor: THEME.gold },
  sectionInactive: { backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.border },
  sectionText: { fontSize: 12, fontWeight: "700" },
  sectionTextActive: { color: THEME.goldText },
  sectionTextInactive: { color: THEME.muted },
  sectionChipContent: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  sectionCountText: { color: THEME.muted, fontSize: 10, marginLeft: 4 },
  todayCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    marginLeft: 6,
    backgroundColor: THEME.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  todayCountText: { color: THEME.plumDeep, fontSize: 10, fontWeight: "900" },

  loading: { paddingVertical: 40, alignItems: "center", justifyContent: "center" },
  inlineLoading: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  inlineLoadingText: { color: THEME.muted, fontSize: 13, fontWeight: "600", marginLeft: 8 },

  content: { paddingHorizontal: 18, paddingTop: 10, width: "100%", maxWidth: 820, alignSelf: "center" },
  todaySection: { marginBottom: 16 },
  todaySectionTitle: {
    color: THEME.plumDeep,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 4,
    marginBottom: 2,
  },
  todayEmpty: {
    marginTop: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    alignItems: "center",
    padding: 20,
  },
  todayEmptyTitle: {
    color: THEME.plum,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 8,
  },

  statsRow: { flexDirection: "row", marginHorizontal: -4, marginBottom: 10 },
  statCard: {
    flex: 1,
    minHeight: 74,
    marginHorizontal: 4,
    borderRadius: 16,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  statValue: { color: THEME.plum, fontSize: 19, fontWeight: "800" },
  statLabel: { color: THEME.muted, fontSize: 11, fontWeight: "600", marginTop: 4 },

  searchInput: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    paddingHorizontal: 14,
    paddingRight: 40,
    color: THEME.ink,
    marginBottom: 4,
  },

  chips: { alignItems: "center", paddingHorizontal: 2, paddingVertical: 8 },
  detailTabsRow: { alignItems: "center", paddingVertical: 10 },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  chip: {
    minHeight: 36,
    minWidth: 70,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginHorizontal: 4,
    marginBottom: 6,
  },
  chipActive: { backgroundColor: THEME.plum, borderWidth: 1, borderColor: THEME.gold },
  chipInactive: { backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.border },
  chipText: { fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: THEME.goldText },
  chipTextInactive: { color: THEME.muted },

  exportButton: {
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: THEME.goldSoft,
    borderWidth: 1,
    borderColor: THEME.gold,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  exportText: { color: THEME.plumDeep, fontSize: 13, fontWeight: "800" },

  card: {
    borderRadius: 16,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginTop: 10,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardHeaderActions: { flexDirection: "row", alignItems: "center" },
  todayPill: {
    marginRight: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
    backgroundColor: THEME.goldSoft,
    color: THEME.plumDeep,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: "800",
    overflow: "hidden",
  },
  agentIdentity: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  cardTitle: { color: THEME.plumDeep, fontSize: 15, fontWeight: "800", flexShrink: 1, marginRight: 8 },
  cardText: { color: THEME.muted, fontSize: 13, marginTop: 5 },
  stagePill: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, alignSelf: "flex-start" },
  stagePillText: { fontSize: 11, fontWeight: "700" },
  statusBadge: {
    borderRadius: 12,
    backgroundColor: THEME.goldSoft,
    color: THEME.plumDeep,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 11,
    fontWeight: "700",
    overflow: "hidden",
  },
  emptyWrap: { alignItems: "center", marginTop: 20 },
  emptyText: { color: THEME.muted, textAlign: "center", marginBottom: 10 },
  agentBadgeRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  agentBadge: {
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginRight: 8,
    fontSize: 11,
    fontWeight: "700",
  },
  agentActive: { backgroundColor: THEME.successBg, color: THEME.successFg },
  agentInactive: { backgroundColor: THEME.dangerBg, color: THEME.dangerFg },
  assignmentOverlay: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 10,
    backgroundColor: THEME.surfaceSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    marginTop: 10,
  },
  assignmentName: { flex: 1, color: THEME.plumDeep, fontSize: 12, fontWeight: "700" },
  assignmentStatus: {
    borderRadius: 10,
    backgroundColor: THEME.goldSoft,
    color: THEME.plumDeep,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "700",
    overflow: "hidden",
  },

  errorBox: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: THEME.dangerBg,
    borderWidth: 1,
    borderColor: "#F3C6CE",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  errorText: { color: THEME.dangerFg, fontSize: 13, fontWeight: "700" },
  warningBox: {
    minHeight: 70,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
    backgroundColor: THEME.goldSoft,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
  },
  warningText: { color: THEME.plumDeep, fontSize: 13, lineHeight: 20, fontWeight: "600" },

  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: THEME.plum,
    borderWidth: 1,
    borderColor: THEME.gold,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    marginTop: 10,
  },
  primaryButtonText: { color: THEME.goldText, fontSize: 14, fontWeight: "800" },
  smallButton: {
    minHeight: 42,
    minWidth: 80,
    borderRadius: 10,
    backgroundColor: THEME.plum,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginHorizontal: 3,
  },
  smallButtonText: { color: THEME.canvas, fontSize: 12, fontWeight: "700" },
  goldButton: { backgroundColor: THEME.goldSoft, borderColor: THEME.gold },
  goldButtonText: { color: THEME.plumDeep },
  deleteButton: { backgroundColor: THEME.dangerBg, borderWidth: 1, borderColor: "#F3C6CE" },
  deleteButtonText: { color: THEME.dangerFg, fontSize: 12, fontWeight: "700" },
  actions: { flexDirection: "row", alignItems: "center", marginTop: 10, marginHorizontal: -3 },

  coordinateRow: { flexDirection: "row", marginTop: 8, marginHorizontal: -3 },
  coordinateInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceSoft,
    marginHorizontal: 3,
    paddingHorizontal: 10,
    color: THEME.ink,
  },
  online: { backgroundColor: THEME.successBg, color: THEME.successFg },
  offline: { backgroundColor: THEME.dangerBg, color: THEME.dangerFg },

  modalBackdrop: { flex: 1, backgroundColor: "rgba(35,10,67,0.28)", justifyContent: "flex-end" },
  modalCard: {
    maxHeight: "90%",
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    backgroundColor: THEME.canvas,
    overflow: "hidden",
  },
  modalHeader: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  modalTitle: { color: THEME.plumDeep, fontSize: 18, fontWeight: "800", flex: 1, marginRight: 12 },
  modalClose: {
    minHeight: 40,
    minWidth: 64,
    borderRadius: 10,
    backgroundColor: THEME.surfaceSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  modalCloseText: { color: THEME.plum, fontSize: 12, fontWeight: "700" },
  modalContent: { paddingHorizontal: 18, paddingTop: 14 },
  modalSectionTitle: { color: THEME.plumDeep, fontSize: 14, fontWeight: "800", marginTop: 4 },
  modalInput: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    paddingHorizontal: 14,
    color: THEME.ink,
    marginBottom: 10,
  },

  stageCard: {
    borderRadius: 12,
    backgroundColor: THEME.surfaceSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
    marginTop: 10,
  },
  stageCardTitle: { color: THEME.plumDeep, fontSize: 14, fontWeight: "800" },
  detailSection: {
    borderRadius: 16,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    marginTop: 12,
  },
  detailSectionTitle: { color: THEME.plumDeep, fontSize: 15, fontWeight: "800", marginBottom: 6 },
  detailRow: {
    minHeight: 40,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceSoft,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  detailLabel: { color: THEME.muted, fontSize: 12, fontWeight: "600", width: "38%", paddingRight: 8 },
  detailValue: { color: THEME.ink, fontSize: 13, fontWeight: "700", flex: 1, textAlign: "right" },

  rowCenter: { flexDirection: "row", alignItems: "center" },
  cardFooter: { marginTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTextTight: { color: THEME.muted, fontSize: 12, marginTop: 2 },
  patientText: { color: THEME.ink, fontSize: 14, fontWeight: "700", marginTop: 8 },
  badge: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "700" },
  progressRow: { flexDirection: "row", alignItems: "center", minWidth: 100 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: THEME.surfaceSoft, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: THEME.gold },
  progressText: { color: THEME.muted, fontSize: 11, fontWeight: "700", marginLeft: 6 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.plum,
    borderWidth: 1,
    borderColor: THEME.gold,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: { color: THEME.goldText, fontSize: 16, fontWeight: "800" },
  searchWrap: { justifyContent: "center" },
  searchClear: {
    position: "absolute",
    right: 8,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  searchClearText: { color: THEME.muted, fontSize: 14, fontWeight: "700" },
  listMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  listMetaText: { color: THEME.muted, fontSize: 13, fontWeight: "600" },
  summaryCard: {
    borderRadius: 16,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
    padding: 14,
    marginTop: 4,
  },
  summaryTitle: { color: THEME.plumDeep, fontSize: 17, fontWeight: "800", flexShrink: 1, marginRight: 8 },
  stageDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  stageState: { color: THEME.muted, fontSize: 11, fontWeight: "700" },
  pickRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  pickName: { color: THEME.plumDeep, fontSize: 15, fontWeight: "700", flex: 1 },
  activityRow: { borderTopWidth: 1, borderTopColor: THEME.border, paddingVertical: 10 },
  activityTitle: { color: THEME.plumDeep, fontSize: 12, fontWeight: "800" },
});