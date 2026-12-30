import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Scanner, bookingApi, scannerApi } from "../../services/api";
import { useAuth } from "../../services/AuthContext";
import { AppLogo } from "../../components/AppLogo";
import { loadAssignments } from "../../services/scannerAgentsStore";
import { ScannerLoader } from "../../components/ScannerLoader";

type Booking = Awaited<ReturnType<typeof bookingApi.getBookingById>>;
type TabFilter = "upcoming" | "completed" | "cancelled";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  gold: "#E5B84B",
  text: "#171717",
  secondary: "#737373",
  border: "#E5E7EB",
  green: "#159A62",
  red: "#D94B63",
};

function formatBookingDate(dateString?: string) {
  if (!dateString) return "Date unavailable";
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCreatedDate(dateString?: string) {
  if (!dateString) return "Not available";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCreatedTime(dateString?: string) {
  if (!dateString) return "Not available";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateTime(dateString?: string) {
  if (!dateString) return "Not available";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSlotLabel(bookingDate?: string, bookingTime?: string) {
  const timePart = bookingTime?.trim() || "";
  if (!bookingDate) return timePart || "Time not available";
  const parsed = new Date(`${bookingDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return timePart ? `${bookingDate} · ${timePart}` : bookingDate;
  }
  const now = new Date();
  const isToday =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();
  if (isToday) return timePart ? `Today, ${timePart}` : "Today";
  const datePart = parsed.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  return timePart ? `${datePart} · ${timePart}` : datePart;
}

type NormalizedBookingStatus =
  | "Pending"
  | "Assigned"
  | "On The Way"
  | "Reached"
  | "Completed"
  | "Cancelled";

function normalizeBookingStatus(status?: string): NormalizedBookingStatus {
  const compact = String(status || "").replace(/[\s_-]/g, "").toLowerCase();
  if (compact === "completed") return "Completed";
  if (compact === "cancelled" || compact === "canceled") return "Cancelled";
  if (compact === "ontheway") return "On The Way";
  if (compact === "inprogress" || compact === "reached") return "Reached";
  if (compact === "assigned") return "Assigned";
  return "Pending";
}

function bookingStatusRank(status: NormalizedBookingStatus): number {
  switch (status) {
    case "Pending":
      return 0;
    case "Assigned":
      return 1;
    case "On The Way":
      return 2;
    case "Reached":
      return 3;
    case "Completed":
    case "Cancelled":
      return 4;
  }
}

function bookingMatchesId(booking: Booking, assignmentBookingId: string): boolean {
  const bookingIds = [booking._id, booking.bookingId]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim());
  return bookingIds.includes(assignmentBookingId.trim());
}

function getStatusTone(status?: string) {
  const normalized = normalizeBookingStatus(status);
  switch (normalized) {
    case "Completed":
      return { color: "#159A62", bgClass: "bg-emerald-50", label: "Completed" };
    case "Cancelled":
      return { color: "#D94B63", bgClass: "bg-red-50", label: "Cancelled" };
    case "On The Way":
      return { color: "#230A43", bgClass: "bg-purple-50", label: "On the way" };
    case "Reached":
      return { color: "#230A43", bgClass: "bg-purple-50", label: "In progress" };
    case "Assigned":
      return { color: "#159A62", bgClass: "bg-emerald-50", label: "Assigned" };
    default:
      return { color: "#9A7314", bgClass: "bg-[#FFF7E2]", label: "Pending" };
  }
}

function getRightUnitLabel(booking: Booking, status: NormalizedBookingStatus) {
  if (booking.scannerId && booking.scannerId.trim()) {
    return booking.scannerId.toLowerCase().startsWith("unit")
      ? booking.scannerId
      : `Unit ${booking.scannerId}`;
  }
  if (status === "Cancelled") return "Unassigned";
  if (status === "Pending") return "Matching GPS...";
  return "Assigning unit...";
}

const BrandBadge = memo(function BrandBadge({ size = 42 }: { size?: number }) {
  return (
    <View className="h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-100 bg-white">
      <AppLogo size={size} />
    </View>
  );
});

const BookingCard = memo(function BookingCard({
  booking,
  onTrack,
}: {
  booking: Booking;
  scanner: Scanner | null;
  onMap: () => void;
  onTrack: () => void;
  isCompact: boolean;
}) {
  const status = normalizeBookingStatus(booking.status);
  const tone = getStatusTone(status);
  const slotText = formatSlotLabel(booking.bookingDate, booking.bookingTime);
  const unitText = getRightUnitLabel(booking, status);
  const isPending = status === "Pending" && !booking.scannerId;

  return (
    <Pressable
      onPress={onTrack}
      className="overflow-hidden rounded-2xl border border-slate-100 bg-white active:opacity-95"
    >
      <View className="flex-row items-center px-4 py-4">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50">
          <Ionicons name="scan-outline" size={21} color={COLORS.purple} />
        </View>

        <View className="ml-3 min-w-0 flex-1 pr-2">
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="text-xs font-semibold text-[#230A43]"
          >
            #{booking.bookingId || booking._id}
          </Text>
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={2}
            className="mt-0.5 text-[15px] font-bold leading-5 text-slate-900"
          >
            {booking.clinicName || "Clinic"}
          </Text>
        </View>

        <View className={`shrink-0 rounded-full px-3 py-1 ${tone.bgClass}`}>
          <Text
            maxFontSizeMultiplier={1.1}
            numberOfLines={1}
            style={{ color: tone.color }}
            className="text-xs font-bold"
          >
            {tone.label}
          </Text>
        </View>
      </View>

      <View className="ml-[68px] border-t border-slate-100" />

      <View className="flex-row items-center justify-between gap-3 px-4 py-3">
        <Text
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
          className="min-w-0 flex-1 text-xs font-medium text-slate-500"
        >
          {slotText}
        </Text>
        <Text
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
          className={`shrink-0 text-xs ${
            isPending ? "font-medium text-slate-400" : "font-bold text-slate-900"
          }`}
        >
          {unitText}
        </Text>
      </View>
    </Pressable>
  );
});

export default function BookingsScreen() {
  const { status } = useAuth();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const padX = isCompact ? 14 : 16;

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [scannerMap, setScannerMap] = useState<Record<string, Scanner>>({});
  const [activeTab, setActiveTab] = useState<TabFilter>("upcoming");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [screenFocused, setScreenFocused] = useState(false);
  const latestLoadId = useRef(0);

  const loadBookings = useCallback(async () => {
    if (status === "loading") return;
    if (status !== "authenticated") {
      setBookings([]);
      setScannerMap({});
      setLoadError(null);
      setLoading(false);
      return;
    }
    const loadId = ++latestLoadId.current;
    try {
      setLoadError(null);
      const validBookings = await bookingApi.getBookings();
      if (loadId !== latestLoadId.current) return;
      const assignments = await loadAssignments().catch((assignmentError) => {
        console.error("Unable to load assignment overlays:", assignmentError);
        return [];
      });
      const normalizedBookings = validBookings.map((booking) => {
        const fetchedStatus = normalizeBookingStatus(booking.status);
        const matchingAssignment = assignments.find((assignment) =>
          bookingMatchesId(booking, assignment.bookingId),
        );
        if (!matchingAssignment) return { ...booking, status: fetchedStatus };
        const cachedStatus = normalizeBookingStatus(matchingAssignment.status);
        const finalStatus =
          fetchedStatus === "Cancelled"
            ? "Cancelled"
            : fetchedStatus === "Completed"
              ? "Completed"
              : bookingStatusRank(cachedStatus) >= bookingStatusRank(fetchedStatus)
                ? cachedStatus
                : fetchedStatus;
        return {
          ...booking,
          status: finalStatus,
          operatorName:
            booking.operatorName || matchingAssignment.assignedAgentName,
          operatorPhone:
            booking.operatorPhone || matchingAssignment.assignedAgentPhone,
        };
      });
      normalizedBookings.sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      });
      setBookings(normalizedBookings);
      try {
        const scanners = await scannerApi.getScanners();
        if (loadId !== latestLoadId.current) return;
        const lookup: Record<string, Scanner> = {};
        scanners.forEach((scanner) => {
          lookup[scanner.deviceId] = scanner;
        });
        setScannerMap(lookup);
      } catch (scannerError) {
        console.error("Unable to load scanners:", scannerError);
        setScannerMap({});
      }
    } catch (error) {
      if (loadId !== latestLoadId.current) return;
      console.error("Booking history error:", error);
      setLoadError(
        error instanceof Error ? error.message : "Unable to load your bookings.",
      );
    } finally {
      if (loadId === latestLoadId.current) setLoading(false);
    }
  }, [status]);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      void loadBookings();
      return () => setScreenFocused(false);
    }, [loadBookings]),
  );

  useEffect(() => {
    if (!screenFocused || status !== "authenticated") return;
    const pollWhenActive = () => {
      if (AppState.currentState === "active") void loadBookings();
    };
    const interval = setInterval(pollWhenActive, 12000);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") pollWhenActive();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [loadBookings, screenFocused, status]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadBookings();
    } finally {
      setRefreshing(false);
    }
  };

  const openMap = async (booking: Booking) => {
    const scanner = booking.scannerId ? scannerMap[booking.scannerId] : undefined;
    if (
      scanner &&
      typeof scanner.latitude === "number" &&
      typeof scanner.longitude === "number" &&
      scanner.latitude !== 0 &&
      scanner.longitude !== 0
    ) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${scanner.latitude},${scanner.longitude}`;
      try {
        await Linking.openURL(url);
      } catch (error) {
        console.error("Unable to open Google Maps:", error);
      }
      return;
    }
    if (booking.clinicAddress) {
      const encoded = encodeURIComponent(booking.clinicAddress);
      const url = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
      try {
        await Linking.openURL(url);
      } catch (error) {
        console.error("Unable to open clinic location:", error);
      }
    }
  };

  const openTracking = (booking: Booking) => {
    router.push({
      pathname: "/booking/tracking",
      params: {
        bookingMongoId: booking._id || "",
        scannerId: booking.scannerId || "",
        clinicName: booking.clinicName || "",
        clinicAddress: booking.clinicAddress || "",
        bookingDate: booking.bookingDate || "",
        bookingTime: booking.bookingTime || "",
      },
    });
  };

  const upcomingBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          normalizeBookingStatus(b.status) !== "Completed" &&
          normalizeBookingStatus(b.status) !== "Cancelled",
      ),
    [bookings],
  );
  const completedBookings = useMemo(
    () => bookings.filter((b) => normalizeBookingStatus(b.status) === "Completed"),
    [bookings],
  );
  const cancelledBookings = useMemo(
    () => bookings.filter((b) => normalizeBookingStatus(b.status) === "Cancelled"),
    [bookings],
  );
  const displayedBookings = useMemo(() => {
    if (activeTab === "completed") return completedBookings;
    if (activeTab === "cancelled") return cancelledBookings;
    return upcomingBookings;
  }, [activeTab, upcomingBookings, completedBookings, cancelledBookings]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />
        <View className="flex-1 items-center justify-center p-6">
          <BrandBadge size={52} />
          <ScannerLoader
            label="Loading your bookings..."
            size={56}
            tintColor={COLORS.purple}
            style={{ marginTop: 12 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* Header matching Profile */}
      <View className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-2">
        <View className="flex-row items-center min-w-0 flex-1">
          <BrandBadge size={42} />
          <View className="ml-3 min-w-0 flex-1">
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="text-[22px] font-extrabold tracking-tight text-slate-900"
            >
              My Bookings
            </Text>
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="mt-0.5 text-xs text-slate-500"
            >
              Manage your scanner appointments
            </Text>
          </View>
        </View>

        <View className="shrink-0 flex-row items-center rounded-full border border-slate-100 bg-white px-3 py-1.5">
          <View className="mr-1.5 h-2 w-2 rounded-full bg-[#159A62]" />
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="text-xs font-semibold text-[#159A62]"
          >
            {upcomingBookings.length} active
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.purple}
            colors={[COLORS.purple]}
          />
        }
        contentContainerStyle={{ paddingHorizontal: padX, paddingBottom: 120 }}
      >
        <View className="mx-auto w-full max-w-[560px]">
          {/* Segmented tabs matching Profile surfaces */}
          <View className="mt-2 flex-row gap-1 rounded-2xl border border-slate-100 bg-white p-1">
            {(
              [
                { key: "upcoming", label: `Upcoming (${upcomingBookings.length})` },
                { key: "completed", label: `Completed (${completedBookings.length})` },
                { key: "cancelled", label: `Cancelled (${cancelledBookings.length})` },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  className={`min-h-[38px] flex-1 min-w-0 items-center justify-center rounded-xl px-1.5 ${
                    selected ? "bg-purple-50" : "bg-transparent"
                  }`}
                >
                  <Text
                    maxFontSizeMultiplier={1.1}
                    numberOfLines={1}
                    className={`text-xs ${
                      selected ? "font-bold text-[#230A43]" : "font-semibold text-slate-500"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text
            maxFontSizeMultiplier={1.15}
            className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Appointments
          </Text>

          {loadError && displayedBookings.length > 0 ? (
            <View className="mb-3 flex-row items-center rounded-2xl border border-red-100 bg-red-50 px-4 py-3">
              <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
              <Text className="ml-2 min-w-0 flex-1 text-xs font-semibold text-[#B4233D]">
                {loadError}
              </Text>
            </View>
          ) : null}

          {displayedBookings.length === 0 ? (
            <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-purple-50">
                <Ionicons name="calendar-outline" size={27} color={COLORS.purple} />
              </View>
              <Text className="mt-3 text-sm font-bold text-slate-900">
                {loadError
                  ? "Unable to load bookings"
                  : activeTab === "upcoming"
                    ? "No upcoming bookings"
                    : activeTab === "completed"
                      ? "No completed scans yet"
                      : "No cancelled bookings"}
              </Text>
              <Text className="mt-1 text-center text-xs leading-5 text-slate-500">
                {loadError ||
                  (activeTab === "upcoming"
                    ? "Book an on-demand intraoral scanner for your clinic or dental lab."
                    : "Appointments in this category will appear here once updated.")}
              </Text>
              {loadError ? (
                <Pressable
                  onPress={handleRefresh}
                  className="mt-4 h-11 flex-row items-center justify-center rounded-2xl bg-[#230A43] px-5 active:opacity-95"
                >
                  <Ionicons name="refresh-outline" size={18} color={COLORS.white} />
                  <Text className="ml-2 text-xs font-bold text-white">Try again</Text>
                </Pressable>
              ) : activeTab === "upcoming" ? (
                <Pressable
                  onPress={() => router.push("/location-picker")}
                  className="mt-4 h-11 flex-row items-center justify-center rounded-2xl bg-[#230A43] px-5 active:opacity-95"
                >
                  <Ionicons name="add-circle-outline" size={18} color={COLORS.white} />
                  <Text className="ml-2 text-xs font-bold text-white">Book a Scan</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View className="gap-3">
              {displayedBookings.map((booking) => (
                <BookingCard
                  key={booking._id || booking.bookingId}
                  booking={booking}
                  scanner={booking.scannerId ? scannerMap[booking.scannerId] ?? null : null}
                  onMap={() => openMap(booking)}
                  onTrack={() => openTracking(booking)}
                  isCompact={isCompact}
                />
              ))}
            </View>
          )}

          {/* Footer matching Profile */}
          <View className="items-center pb-5 pt-8">
            <AppLogo size={156} />
            <Text className="mt-2 text-[10px] text-slate-400">
              Digital dentistry. Connected workflow.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}