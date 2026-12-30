import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Location from "expo-location";

import {
  AgentBookingAssignment,
  ScannerAgent,
  clearCurrentLocalAgentId,
  estimateEtaMinutes,
  getDistanceKm,
  getCurrentActiveLocalAgent,
  loadAssignments,
  setAgentAvailability,
  updateAgentLocation,
  updateAssignmentStatus,
} from "../../services/scannerAgentsStore";
import { unregisterPushToken } from "../../services/notifications";
import { useStaffAuth } from "../../services/StaffAuthContext";
import { staffApi } from "../../services/staffApi";
import { ScannerLoader } from "../../components/ScannerLoader";

const COLORS = {
  background: "#FAF8FC",
  white: "#FFFFFF",
  plum: "#3A145C",
  plumDeep: "#230A43",
  gold: "#C89B3C",
  goldSoft: "#FFF6DF",
  border: "#E6DDF0",
  muted: "#6E657A",
  success: "#157A4B",
  successSoft: "#E8F7EE",
  danger: "#A61B36",
  dangerSoft: "#FDF0F2",
};

const AVAILABILITIES: ScannerAgent["availability"][] = [
  "Available",
  "Busy",
  "Offline",
];

function nextBookingAction(status: AgentBookingAssignment["status"]) {
  if (status === "Assigned") {
    return {
      label: "On the Way",
      nextStatus: "OnTheWay" as const,
      icon: "navigate-outline" as const,
    };
  }
  if (status === "OnTheWay") {
    return {
      label: "Start Scan",
      nextStatus: "InProgress" as const,
      icon: "scan-outline" as const,
    };
  }
  if (status === "InProgress") {
    return {
      label: "Complete Visit",
      nextStatus: "Completed" as const,
      icon: "checkmark-circle-outline" as const,
    };
  }
  return null;
}

function formatLocationTimestamp(value?: string) {
  if (!value) return "No location yet";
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

function distanceToClinic(
  agent: ScannerAgent | null,
  assignment: AgentBookingAssignment,
) {
  const location = agent?.lastLocation;
  if (
    !location ||
    typeof assignment.clinicLatitude !== "number" ||
    typeof assignment.clinicLongitude !== "number"
  ) {
    return null;
  }
  return getDistanceKm(
    location.latitude,
    location.longitude,
    assignment.clinicLatitude,
    assignment.clinicLongitude,
  );
}

export default function AgentDashboardScreen() {
  const { staffType, token } = useStaffAuth();
  const [agent, setAgent] = useState<ScannerAgent | null>(null);
  const [assignments, setAssignments] = useState<AgentBookingAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [locationPermissionGranted, setLocationPermissionGranted] = useState<boolean | null>(null);
  const [locationPermissionBusy, setLocationPermissionBusy] = useState(false);
  const [gpsTracking, setGpsTracking] = useState(false);
  const [locationError, setLocationError] = useState("");
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const activeAgentId = agent?.id;
  const activeAgentAvailability = agent?.availability;

  const requestForegroundLocation = useCallback(async () => {
    setLocationPermissionBusy(true);
    try {
      const currentPermission = await Location.getForegroundPermissionsAsync();
      const permission = currentPermission.granted
        ? currentPermission
        : await Location.requestForegroundPermissionsAsync();
      const granted = permission.granted || permission.status === "granted";
      setLocationPermissionGranted(granted);
      setLocationError(
        granted
          ? ""
          : "Location permission is required to share your live position with the Admin.",
      );
      if (!granted) setGpsTracking(false);
    } catch (permissionError) {
      console.error("Unable to request Scanner Agent location permission:", permissionError);
      setLocationPermissionGranted(false);
      setLocationError(
        permissionError instanceof Error
          ? permissionError.message
          : "Unable to request location permission.",
      );
      setGpsTracking(false);
    } finally {
      setLocationPermissionBusy(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setError("");
      const currentAgent = await getCurrentActiveLocalAgent();
      if (!currentAgent) {
        await clearCurrentLocalAgentId();
        router.replace("/signin");
        return;
      }
      const localAssignments = await loadAssignments();
      setAgent(currentAgent);
      let merged = localAssignments.filter(
        (assignment) => assignment.assignedAgentId === currentAgent.id,
      );

      if (staffType === "employee" && token) {
        try {
          const backendBookings = await staffApi.getAgentScannerBookings(token);
          const backendAssignments: AgentBookingAssignment[] = backendBookings.map(
            (booking) => ({
              bookingId: booking.bookingId || booking._id || "",
              clinicName: booking.clinicName || "",
              city: booking.city || "",
              bookingDate: booking.bookingDate || "",
              bookingTime: booking.bookingTime || "",
              scannerId: booking.scannerId || "",
              priority: booking.priority || "Normal",
              clinicLatitude:
                booking.clinicLatitude ?? booking.latitude,
              clinicLongitude:
                booking.clinicLongitude ?? booking.longitude,
              clinicAddress: booking.clinicAddress || "",
              assignedAgentId: currentAgent.id,
              assignedAgentName: currentAgent.name,
              assignedAgentPhone: currentAgent.phone,
              status:
                booking.status === "On The Way"
                  ? "OnTheWay"
                  : booking.status === "Reached"
                    ? "InProgress"
                    : booking.status === "Completed"
                      ? "Completed"
                      : booking.status === "Pending"
                        ? "Pending"
                        : "Assigned",
              updatedAt: new Date().toISOString(),
            }),
          );
          merged = [
            ...merged,
            ...backendAssignments.filter(
              (backendItem) =>
                !merged.some((localItem) => localItem.bookingId === backendItem.bookingId),
            ),
          ];
        } catch (backendError) {
          console.warn("Unable to load backend agent assignments:", backendError);
        }
      }
      setAssignments(merged);
    } catch (loadError) {
      console.error("Unable to load Scanner Agent dashboard:", loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load your assigned bookings.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [staffType, token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  useEffect(() => {
    if (!activeAgentId || locationPermissionGranted !== null) return;
    const timer = setTimeout(() => {
      void requestForegroundLocation();
    }, 0);
    return () => clearTimeout(timer);
  }, [activeAgentId, locationPermissionGranted, requestForegroundLocation]);

  useEffect(() => {
    if (
      !activeAgentId ||
      activeAgentAvailability === "Offline" ||
      locationPermissionGranted !== true
    ) {
      return;
    }

    let active = true;
    let savingLocation = false;
    let subscription: Location.LocationSubscription | null = null;
    void Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 8000,
        distanceInterval: 10,
      },
      (position) => {
        if (!active || savingLocation) return;
        savingLocation = true;
        void updateAgentLocation(activeAgentId, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          heading: position.coords.heading,
          speed: position.coords.speed,
          updatedAt: new Date(position.timestamp).toISOString(),
        })
          .then((updatedAgent) => {
            if (active) {
              setAgent(updatedAgent);
              setLocationError("");
                if (staffType === "employee" && token) {
                  const activeAssignment = assignments.find(
                    (assignment) =>
                      assignment.status !== "Completed",
                  );
                  if (activeAssignment?.bookingId) {
                    void staffApi.updateAgentScannerLocation(
                      token,
                      activeAssignment.bookingId,
                      {
                        agentLatitude: position.coords.latitude,
                        agentLongitude: position.coords.longitude,
                        agentHeading: position.coords.heading,
                        agentSpeed: position.coords.speed,
                      },
                    ).catch((backendError: unknown) => {
                      console.warn("Unable to sync agent location:", backendError);
                    });
                  }
                }
            }
          })
          .catch((updateError: unknown) => {
            console.error("Unable to save Scanner Agent location:", updateError);
            if (active) {
              setLocationError(
                updateError instanceof Error
                  ? updateError.message
                  : "Unable to save your current location.",
              );
            }
          })
          .finally(() => {
            savingLocation = false;
          });
      },
    )
      .then((nextSubscription) => {
        if (!active) {
          nextSubscription.remove();
          return;
        }
        subscription = nextSubscription;
        locationSubscription.current = nextSubscription;
        setGpsTracking(true);
      })
      .catch((watchError: unknown) => {
        console.error("Unable to start Scanner Agent location tracking:", watchError);
        if (active) {
          setGpsTracking(false);
          setLocationError(
            watchError instanceof Error
              ? watchError.message
              : "Unable to start live GPS tracking.",
          );
        }
      });

    return () => {
      active = false;
      subscription?.remove();
      if (locationSubscription.current === subscription) {
        locationSubscription.current = null;
      }
    };
  }, [
    activeAgentAvailability,
    activeAgentId,
    assignments,
    locationPermissionGranted,
    staffType,
    token,
  ]);

  const summary = useMemo(
    () => [
      {
        label: "Assigned",
        value: assignments.filter((item) => item.status === "Assigned").length,
      },
      {
        label: "Active",
        value: assignments.filter(
          (item) => item.status === "OnTheWay" || item.status === "InProgress",
        ).length,
      },
      {
        label: "Completed",
        value: assignments.filter((item) => item.status === "Completed").length,
      },
    ],
    [assignments],
  );

  const changeAvailability = useCallback(
    async (availability: ScannerAgent["availability"]) => {
      if (!agent) return;
      setBusyKey("availability");
      try {
        const updatedAgent = await setAgentAvailability(agent.id, availability);
        setAgent(updatedAgent);
        if (availability === "Offline") setGpsTracking(false);
      } catch (availabilityError) {
        Alert.alert(
          "Availability update failed",
          availabilityError instanceof Error
            ? availabilityError.message
            : "Unable to update your availability.",
        );
      } finally {
        setBusyKey("");
      }
    },
    [agent],
  );

  const changeAssignmentStatus = useCallback(
    async (
      assignment: AgentBookingAssignment,
      nextStatus: AgentBookingAssignment["status"],
    ) => {
      setBusyKey(assignment.bookingId);
      try {
        await updateAssignmentStatus(assignment.bookingId, nextStatus);
        if (token && agent?.lastLocation) {
          const backendStatus =
            nextStatus === "OnTheWay"
              ? "On The Way"
              : nextStatus === "InProgress"
                ? "Reached"
                : "Completed";
          try {
            await staffApi.updateAgentScannerLocation(
              token,
              assignment.bookingId,
              {
                agentLatitude: agent.lastLocation.latitude,
                agentLongitude: agent.lastLocation.longitude,
                agentHeading: agent.lastLocation.heading,
                agentSpeed: agent.lastLocation.speed,
                status: backendStatus,
              },
            );
          } catch (statusSyncError) {
            console.warn("Unable to sync agent status:", statusSyncError);
          }
        }
        await loadDashboard();
      } catch (statusError) {
        Alert.alert(
          "Booking update failed",
          statusError instanceof Error
            ? statusError.message
            : "Unable to update this booking.",
        );
      } finally {
        setBusyKey("");
      }
    },
    [agent, loadDashboard, token],
  );

  const navigateToClinic = useCallback(async (assignment: AgentBookingAssignment) => {
    const hasCoordinates =
      typeof assignment.clinicLatitude === "number" &&
      typeof assignment.clinicLongitude === "number";
    const destination = hasCoordinates
      ? `${assignment.clinicLatitude},${assignment.clinicLongitude}`
      : `${assignment.clinicName} ${assignment.city}`.trim();
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    try {
      await Linking.openURL(url);
    } catch (navigationError) {
      Alert.alert(
        "Navigation unavailable",
        navigationError instanceof Error
          ? navigationError.message
          : "Unable to open Google Maps directions.",
      );
    }
  }, []);

  const retryLocation = () => {
    setLocationPermissionGranted(null);
    setLocationError("");
    setGpsTracking(false);
  };

  const signOut = async () => {
    try {
      locationSubscription.current?.remove();
      locationSubscription.current = null;
      setGpsTracking(false);
      if (agent?.id) {
        void unregisterPushToken("agent", undefined, agent.id);
      }
      await clearCurrentLocalAgentId();
      router.replace("/signin");
    } catch (signOutError) {
      Alert.alert(
        "Sign out failed",
        signOutError instanceof Error
          ? signOutError.message
          : "Unable to end the Scanner Agent session.",
      );
    }
  };

  const refresh = () => {
    setRefreshing(true);
    void loadDashboard();
  };
  const gpsLabel = gpsTracking
    ? "GPS Live"
    : agent?.availability === "Offline"
      ? "GPS Paused"
      : locationPermissionGranted === false
        ? "GPS Off"
        : "GPS Starting";

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.plum} />
          <Text style={styles.mutedText}>Loading your Scanner Agent dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <View style={styles.logoMark}>
            <Ionicons name="scan-outline" size={21} color={COLORS.gold} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Scanner Agent</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {agent?.name || "Captain dashboard"}
            </Text>
            <View style={styles.gpsMetaRow}>
              <Text
                style={[
                  styles.gpsBadge,
                  gpsTracking ? styles.gpsBadgeLive : styles.gpsBadgePaused,
                ]}
              >
                {gpsLabel}
              </Text>
              <Text style={styles.gpsUpdated}>
                Updated {formatLocationTimestamp(agent?.lastLocation?.updatedAt)}
              </Text>
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          style={styles.signOutButton}
        >
          <Ionicons name="log-out-outline" size={17} color={COLORS.plum} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={COLORS.plum}
          />
        }
      >
        {locationPermissionGranted === false || locationError ? (
          <View style={styles.locationNotice}>
            <Text style={styles.locationNoticeText}>
              {locationError ||
                "Allow foreground location to share live movement with the Admin."}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={locationPermissionBusy}
              onPress={retryLocation}
              style={[styles.locationRetry, locationPermissionBusy && styles.disabled]}
            >
              {locationPermissionBusy ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.locationRetryText}>
                  {locationPermissionGranted === false
                    ? "Retry Location Permission"
                    : "Retry GPS Tracking"}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadDashboard()} style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.summaryRow}>
          {summary.map((item) => (
            <View key={item.label} style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{item.value}</Text>
              <Text style={styles.summaryLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Availability</Text>
          <Text style={styles.mutedText}>
            Choose whether you can receive scanner bookings.
          </Text>
          <View style={styles.availabilityRow}>
            {AVAILABILITIES.map((availability) => {
              const selected = agent?.availability === availability;
              return (
                <Pressable
                  key={availability}
                  accessibilityRole="button"
                  disabled={busyKey === "availability" || !agent}
                  onPress={() => void changeAvailability(availability)}
                  style={[
                    styles.availabilityButton,
                    selected && styles.availabilityButtonSelected,
                    busyKey === "availability" && styles.disabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.availabilityText,
                      selected && styles.availabilityTextSelected,
                    ]}
                  >
                    {availability}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.bookingHeader}>
          <View>
            <Text style={styles.sectionTitle}>Your Bookings</Text>
            <Text style={styles.mutedText}>
              {assignments.length} local assignment{assignments.length === 1 ? "" : "s"}
            </Text>
          </View>
          {agent ? (
            <View style={styles.agentTag}>
              <Text style={styles.agentTagText}>{agent.assignedScannerId}</Text>
            </View>
          ) : null}
        </View>

        {assignments.length ? (
          assignments.map((assignment) => {
            const action = nextBookingAction(assignment.status);
            const distance = distanceToClinic(agent, assignment);
            return (
              <View key={assignment.bookingId} style={styles.bookingCard}>
                <View style={styles.bookingTopRow}>
                  <Text style={styles.bookingTitle} numberOfLines={1}>
                    {assignment.clinicName}
                  </Text>
                  <Text
                    style={[
                      styles.statusBadge,
                      assignment.status === "Completed"
                        ? styles.completedBadge
                        : assignment.status === "InProgress" ||
                            assignment.status === "OnTheWay"
                          ? styles.activeBadge
                          : styles.pendingBadge,
                    ]}
                  >
                    {assignment.status}
                  </Text>
                </View>
                <Text style={styles.bookingMeta}>
                  {[
                    assignment.clinicAddress,
                    assignment.city,
                    assignment.bookingDate,
                    assignment.bookingTime,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Schedule not provided"}
                </Text>
                <Text style={styles.bookingMeta}>
                  Scanner: {assignment.scannerId || agent?.assignedScannerId || "Not provided"}
                  {" · "}Priority: {assignment.priority || "Normal"}
                </Text>
                <Text style={styles.bookingMeta}>
                  {distance === null
                    ? "Distance and ETA require your live GPS and clinic coordinates."
                    : `Distance to clinic: ${distance.toFixed(1)} km · ETA ~${estimateEtaMinutes(distance)} min`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void navigateToClinic(assignment)}
                  style={styles.navigateButton}
                >
                  <Ionicons name="navigate-outline" size={17} color={COLORS.plum} />
                  <Text style={styles.navigateButtonText}>Navigate to Clinic</Text>
                </Pressable>
                {action ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busyKey === assignment.bookingId}
                    onPress={() =>
                      void changeAssignmentStatus(assignment, action.nextStatus)
                    }
                    style={[
                      styles.actionButton,
                      busyKey === assignment.bookingId && styles.disabled,
                    ]}
                  >
                    {busyKey === assignment.bookingId ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Ionicons name={action.icon} size={18} color={COLORS.white} />
                        <Text style={styles.actionButtonText}>{action.label}</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
              </View>
            );
          })
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={28} color={COLORS.gold} />
            <Text style={styles.emptyTitle}>No bookings assigned yet</Text>
            <Text style={styles.mutedText}>
              New assignments will appear here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { flexDirection: "row", alignItems: "center", flex: 1 },
  logoMark: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: COLORS.plum,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginRight: 11,
  },
  headerCopy: { flex: 1 },
  title: { color: COLORS.plumDeep, fontSize: 18, fontWeight: "800" },
  subtitle: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  gpsMetaRow: { flexDirection: "row", alignItems: "center", marginTop: 5 },
  gpsBadge: {
    overflow: "hidden",
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 9,
    fontWeight: "800",
  },
  gpsBadgeLive: { color: COLORS.success, backgroundColor: COLORS.successSoft },
  gpsBadgePaused: { color: COLORS.muted, backgroundColor: COLORS.background },
  gpsUpdated: { color: COLORS.muted, fontSize: 10, marginLeft: 7 },
  signOutButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    marginLeft: 8,
  },
  signOutText: { color: COLORS.plum, fontSize: 12, fontWeight: "700", marginLeft: 4 },
  content: { width: "100%", maxWidth: 760, alignSelf: "center", padding: 16, paddingBottom: 36 },
  summaryRow: { flexDirection: "row", marginHorizontal: -4, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 86,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    marginHorizontal: 4,
  },
  summaryValue: { color: COLORS.plum, fontSize: 22, fontWeight: "800" },
  summaryLabel: { color: COLORS.muted, fontSize: 11, fontWeight: "600", marginTop: 4 },
  panel: {
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 18,
  },
  sectionTitle: { color: COLORS.plumDeep, fontSize: 16, fontWeight: "800" },
  mutedText: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  locationNotice: {
    borderRadius: 14,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
    padding: 12,
    marginBottom: 12,
  },
  locationNoticeText: { color: COLORS.plumDeep, fontSize: 12, lineHeight: 18 },
  locationRetry: {
    minHeight: 38,
    alignSelf: "flex-start",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: COLORS.plum,
    paddingHorizontal: 12,
    marginTop: 9,
  },
  locationRetryText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  availabilityRow: { flexDirection: "row", marginHorizontal: -3, marginTop: 13 },
  availabilityButton: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    marginHorizontal: 3,
    paddingHorizontal: 4,
  },
  availabilityButtonSelected: { backgroundColor: COLORS.plum, borderColor: COLORS.gold },
  availabilityText: { color: COLORS.muted, fontSize: 11, fontWeight: "700" },
  availabilityTextSelected: { color: COLORS.white },
  bookingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  agentTag: {
    maxWidth: 130,
    borderRadius: 10,
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  agentTagText: { color: COLORS.plumDeep, fontSize: 11, fontWeight: "700" },
  bookingCard: {
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginTop: 10,
  },
  bookingTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bookingTitle: { color: COLORS.plumDeep, fontSize: 15, fontWeight: "800", flex: 1, marginRight: 8 },
  statusBadge: {
    overflow: "hidden",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "700",
  },
  pendingBadge: { color: COLORS.plumDeep, backgroundColor: COLORS.goldSoft },
  activeBadge: { color: COLORS.plum, backgroundColor: "#EFEAFF" },
  completedBadge: { color: COLORS.success, backgroundColor: COLORS.successSoft },
  bookingMeta: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  navigateButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginTop: 10,
  },
  navigateButtonText: { color: COLORS.plum, fontSize: 12, fontWeight: "800", marginLeft: 6 },
  actionButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.plum,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginTop: 13,
  },
  actionButtonText: { color: COLORS.white, fontSize: 13, fontWeight: "800", marginLeft: 7 },
  emptyCard: {
    alignItems: "center",
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    marginTop: 10,
  },
  emptyTitle: { color: COLORS.plumDeep, fontSize: 14, fontWeight: "800", marginTop: 8 },
  errorCard: {
    borderRadius: 14,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: "#F3C6CE",
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: "600" },
  retryButton: { alignSelf: "flex-start", marginTop: 10, paddingVertical: 5 },
  retryText: { color: COLORS.plum, fontSize: 12, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.5 },
});
