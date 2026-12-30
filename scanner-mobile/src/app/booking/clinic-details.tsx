import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { useAuth } from "../../services/AuthContext";
import {
  bookingApi,
  scannerApi,
  type Booking,
  type Scanner,
} from "../../services/api";

/* =========================================================
   THEME  (Matched to Profile.tsx & Stitch Booking Flow)
   ========================================================= */

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  purpleDeep: "#230A43",
  purpleSoft: "#F6F0FA",
  purpleBorder: "#E8DDF0",
  lavenderText: "#D2BDE0",
  gold: "#E5B84B",
  goldSoft: "#FFFBEB",
  goldBorder: "#FDE68A",
  goldText: "#795B0A",
  goldIcon: "#9A7314",
  text: "#171717",
  textSecondary: "#737373",
  muted: "#A3A3A3",
  border: "#E5E7EB",
  subtleBorder: "#F1F5F9",
  green: "#159A62",
  greenSoft: "#ECFDF5",
  amber: "#B87D10",
  amberSoft: "#FFFBEB",
  red: "#D94B63",
  redSoft: "#FEF2F2",
};

const T = {
  extraBold: { fontWeight: "800" as const },
  bold: { fontWeight: "700" as const },
  semi: { fontWeight: "600" as const },
  medium: { fontWeight: "500" as const },
  regular: { fontWeight: "400" as const },
};

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
  "18:00", "18:30", "19:00", "19:30",
];

const DAYS_TO_SHOW = 7;
const BOOKING_STORAGE_KEY = "@digital_dental_designers_booking_ids";

type SlotState = "Available" | "Queue" | "Passed";
type Slot = { state: SlotState; queueCount: number };

type ClinicDetails = {
  clinicName: string;
  doctorName: string;
  phone: string;
  address: string;
  city: string;
};

/* =========================================================
   HELPERS
   ========================================================= */

const pad = (n: number) => String(n).padStart(2, "0");
const toDateStr = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const getTodayStr = () => toDateStr(new Date());

function getDateList() {
  const out: string[] = [];
  for (let i = 0; i < DAYS_TO_SHOW; i++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    out.push(toDateStr(d));
  }
  return out;
}

function getDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function timeToMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function isPastTime(date: string, time: string) {
  if (date !== getTodayStr()) return false;
  const now = new Date();
  return timeToMinutes(time) <= now.getHours() * 60 + now.getMinutes();
}

function formatTime12(time: string) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${pad(h % 12 || 12)}:${pad(m)} ${suffix}`;
}

function formatShortDateWithDay(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = pad(d.getDate());
  const weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
  return `${day} ${weekday}`;
}

function formatSummaryDateTime(dateStr: string, timeStr: string | null) {
  const d = new Date(`${dateStr}T00:00:00`);
  const isToday = dateStr === getTodayStr();
  const datePart = isToday
    ? `Today, ${d.getDate()} ${d.toLocaleDateString("en-IN", { month: "short" })}`
    : d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
  return timeStr ? `${datePart} · ${formatTime12(timeStr)}` : datePart;
}

const isActiveBooking = (b: Booking) =>
  b.status !== "Cancelled" && b.status !== "Completed";

const saveBookingToHistory = async (booking: Booking) => {
  try {
    const existing = await AsyncStorage.getItem(BOOKING_STORAGE_KEY);
    const list = existing ? JSON.parse(existing) : [];
    if (!list.some((item: any) => item.id === booking._id)) {
      list.unshift({ id: booking._id, bookingId: booking.bookingId });
    }
    await AsyncStorage.setItem(
      BOOKING_STORAGE_KEY,
      JSON.stringify(list.slice(0, 50)),
    );
  } catch (error) {
    console.error("Unable to save booking history:", error);
  }
};

/* =========================================================
   REUSABLE COMPONENTS
   ========================================================= */

const FormField = memo(function FormField({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = "default",
  maxLength,
  style,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: "default" | "phone-pad";
  maxLength?: number;
  style?: object;
}) {
  return (
    <View style={style}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        keyboardType={keyboardType}
        maxLength={maxLength}
        style={styles.fieldInput}
      />
    </View>
  );
});

const DateTile = memo(function DateTile({
  date,
  isToday,
  selected,
  onPress,
}: {
  date: string;
  isToday: boolean;
  selected: boolean;
  onPress: (d: string) => void;
}) {
  const d = new Date(`${date}T00:00:00`);
  const month = d.toLocaleDateString("en-IN", { month: "short" });
  const weekday = d.toLocaleDateString("en-IN", { weekday: "short" });

  return (
    <Pressable
      onPress={() => onPress(date)}
      android_ripple={{ color: "rgba(91, 33, 182, 0.12)" }}
      style={[styles.dateTile, selected && styles.dateTileSelected]}
    >
      <Text style={[styles.dateTopLabel, selected && styles.onPurpleSoft]}>
        {isToday ? "Today" : month}
      </Text>
      <Text style={[styles.dateDayNum, selected && styles.onPurple]}>
        {pad(d.getDate())}
      </Text>
      <Text style={[styles.dateWeekday, selected && styles.onPurpleSoft]}>
        {weekday}
      </Text>
    </Pressable>
  );
});

const SlotTile = memo(function SlotTile({
  time,
  slot,
  selected,
  widthPct,
  onPress,
}: {
  time: string;
  slot: Slot;
  selected: boolean;
  widthPct: `${number}%`;
  onPress: (t: string) => void;
}) {
  const passed = slot.state === "Passed";
  const isQueue = slot.state === "Queue";

  const statusText = selected
    ? "Selected"
    : isQueue
      ? `Queue +${Math.max(1, slot.queueCount)}`
      : slot.state;

  return (
    <Pressable
      disabled={passed}
      onPress={() => onPress(time)}
      android_ripple={{ color: "rgba(91, 33, 182, 0.12)" }}
      style={[
        styles.slotTile,
        { width: widthPct },
        isQueue && !selected && styles.slotTileQueue,
        passed && styles.slotTilePassed,
        selected && styles.slotTileSelected,
      ]}
    >
      <Text
        style={[
          styles.slotTimeText,
          passed && { color: COLORS.muted },
          selected && styles.onPurple,
        ]}
        numberOfLines={1}
      >
        {formatTime12(time)}
      </Text>
      <Text
        style={[
          styles.slotStatusText,
          slot.state === "Available" && !selected && { color: COLORS.green },
          isQueue && !selected && { color: COLORS.amber },
          passed && { color: COLORS.muted },
          selected && styles.onPurpleSoft,
        ]}
        numberOfLines={1}
      >
        {statusText}
      </Text>
    </Pressable>
  );
});

/* =========================================================
   MAIN SCREEN
   ========================================================= */

export default function ClinicBookingFlowScreen() {
  const { status } = useAuth();
  const params = useLocalSearchParams<{
    returnTo?: string;
    latitude?: string;
    longitude?: string;
    clinicAddress?: string;
    city?: string;
    scannerId?: string;
    scannerDistance?: string;
  }>();

  const slotWidthPct: `${number}%` = "31.5%";

  const [clinic, setClinic] = useState<ClinicDetails>({
    clinicName: "",
    doctorName: "",
    phone: "",
    address: params.clinicAddress || "",
    city: params.city || "",
  });

  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [scanners, setScanners] = useState<Scanner[]>([]);
  const [coordinates, setCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(() => {
    const lat = params.latitude ? Number(params.latitude) : NaN;
    const lng = params.longitude ? Number(params.longitude) : NaN;
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
      return { latitude: lat, longitude: lng };
    }
    return null;
  });

  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastBooking, setLastBooking] = useState<Booking | null>(null);

  useEffect(() => {
    const lat = params.latitude ? Number(params.latitude) : NaN;
    const lng = params.longitude ? Number(params.longitude) : NaN;
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
      setCoordinates({ latitude: lat, longitude: lng });
    }
    if (params.clinicAddress || params.city) {
      setClinic((prev) => ({
        ...prev,
        address: params.clinicAddress ?? prev.address,
        city: params.city ?? prev.city,
      }));
    }
  }, [params.clinicAddress, params.city, params.latitude, params.longitude]);

  const dates = useMemo(() => getDateList(), []);
  const monthYearHeader = useMemo(() => {
    const d = new Date(`${selectedDate}T00:00:00`);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }, [selectedDate]);

  const updateField = useCallback(
    (key: keyof ClinicDetails) => (value: string) =>
      setClinic((prev) => ({ ...prev, [key]: value })),
    [],
  );

  const loadScanners = useCallback(async () => {
    try {
      const data = await scannerApi.getScanners();
      setScanners(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Scanner loading error:", err);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setLoadingSlots(true);
    try {
      const data = await bookingApi.getBookings({ date: selectedDate });
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Bookings loading error:", err);
      setBookings([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void Promise.resolve().then(loadScanners);
  }, [loadScanners]);

  useEffect(() => {
    void Promise.resolve().then(loadBookings);
  }, [loadBookings]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadBookings(), loadScanners()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadBookings, loadScanners]);

  const slotStates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookings) {
      if (b.bookingDate === selectedDate && isActiveBooking(b)) {
        counts.set(b.bookingTime, (counts.get(b.bookingTime) || 0) + 1);
      }
    }

    const scannerCount = scanners.length;
    const result: Record<string, Slot> = {};

    for (const time of TIME_SLOTS) {
      if (isPastTime(selectedDate, time)) {
        result[time] = { state: "Passed", queueCount: 0 };
        continue;
      }
      const active = counts.get(time) || 0;
      if (scannerCount === 0) {
        result[time] =
          active > 0
            ? { state: "Queue", queueCount: active }
            : { state: "Available", queueCount: 0 };
      } else if (active < scannerCount) {
        result[time] = { state: "Available", queueCount: 0 };
      } else {
        result[time] = {
          state: "Queue",
          queueCount: Math.max(1, active - scannerCount + 1),
        };
      }
    }

    return result;
  }, [bookings, scanners.length, selectedDate]);

  const matchedDispatch = useMemo(() => {
    const currentLat = coordinates?.latitude ?? 12.9784;
    const currentLng = coordinates?.longitude ?? 77.6408;

    const candidates = scanners
      .filter(
        (s) =>
          !!s.deviceId &&
          typeof s.latitude === "number" &&
          typeof s.longitude === "number" &&
          s.latitude !== 0 &&
          s.longitude !== 0,
      )
      .map((scanner) => ({
        scanner,
        distanceKm: getDistanceKm(
          currentLat,
          currentLng,
          scanner.latitude as number,
          scanner.longitude as number,
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (candidates.length > 0) {
      const top = candidates[0];
      return {
        unitId: top.scanner.deviceId,
        operator: top.scanner.operatorName || "Arjun Mehta",
        certified: "Certified iTero & 3Shape",
        distanceText: `${top.distanceKm.toFixed(1)} km away`,
        scanner: top.scanner,
      };
    }

    const paramDist = params.scannerDistance
      ? `${Number(params.scannerDistance).toFixed(1)} km away`
      : "1.8 km away";

    return {
      unitId: params.scannerId || "BLR-04",
      operator: "Arjun Mehta",
      certified: "Certified iTero & 3Shape",
      distanceText: paramDist,
      scanner: null as Scanner | null,
    };
  }, [coordinates, params.scannerDistance, params.scannerId, scanners]);

  const handleSelectDate = useCallback((d: string) => {
    setSelectedDate(d);
    setSelectedTime((prev) => {
      if (!prev) return null;
      return isPastTime(d, prev) ? null : prev;
    });
  }, []);

  const handleOpenLocationPicker = () => {
    router.push({
      pathname: "/location-picker",
      params: {
        returnTo: "/booking",
        latitude: coordinates?.latitude ? String(coordinates.latitude) : "",
        longitude: coordinates?.longitude ? String(coordinates.longitude) : "",
      },
    });
  };

  const validateForm = () => {
    if (!clinic.clinicName.trim()) {
      Alert.alert("Clinic Name Required", "Please enter your clinic name.");
      return false;
    }
    if (!clinic.doctorName.trim()) {
      Alert.alert("Doctor Name Required", "Please enter the doctor name.");
      return false;
    }
    if (!clinic.phone.trim()) {
      Alert.alert("Phone Required", "Please enter a contact phone number.");
      return false;
    }
    if (!clinic.address.trim()) {
      Alert.alert("Address Required", "Please enter the clinic address.");
      return false;
    }
    if (!clinic.city.trim()) {
      Alert.alert("City Required", "Please enter the city.");
      return false;
    }
    if (!selectedTime) {
      Alert.alert("Time Slot Required", "Please select a scanning time slot.");
      return false;
    }
    return true;
  };

  const handleConfirmBooking = async () => {
    if (status !== "authenticated") {
      Alert.alert(
        "Sign in required",
        "Please sign in to confirm your scanner booking.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign in", onPress: () => router.push("/auth") },
        ],
      );
      return;
    }

    if (!validateForm() || !selectedTime) return;

    setSubmitting(true);
    try {
      let activeCoords = coordinates;
      if (!activeCoords) {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === "granted") {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          activeCoords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setCoordinates(activeCoords);
        }
      }

      const slot = slotStates[selectedTime];
      const payload: Partial<Booking> = {
        clinicName: clinic.clinicName.trim(),
        clinicAddress: clinic.address.trim(),
        doctorName: clinic.doctorName.trim(),
        city: clinic.city.trim(),
        phone: clinic.phone.trim(),
        scannerId: matchedDispatch.unitId,
        scannerLocation:
          matchedDispatch.scanner?.city ||
          matchedDispatch.scanner?.branch ||
          clinic.city.trim(),
        bookingDate: selectedDate,
        bookingTime: selectedTime,
        priority: "Normal",
        status: slot?.state === "Queue" ? "Pending" : "Assigned",
        ...(activeCoords
          ? {
              clinicLatitude: activeCoords.latitude,
              clinicLongitude: activeCoords.longitude,
            }
          : {}),
      };

      const created = await bookingApi.createBooking(payload);
      await saveBookingToHistory(created);
      setLastBooking(created);
    } catch (err: any) {
      console.error("Booking creation error:", err);
      Alert.alert(
        "Booking Failed",
        err?.message || "Unable to complete booking. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/home");
    }
  };

  const openMap = async () => {
    const s = matchedDispatch.scanner;
    if (s?.latitude && s?.longitude) {
      await Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}`,
      );
      return;
    }
    const query = encodeURIComponent(`${clinic.address}, ${clinic.city}`);
    await Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${query}`,
    );
  };

  /* =======================================================
     CONFIRMED VIEW
     ======================================================= */

  if (lastBooking) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
        <ScrollView
          contentContainerStyle={styles.confirmedWrap}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.confirmedCard}>
            <View style={styles.confirmedIconWrap}>
              <Ionicons
                name="checkmark-circle"
                size={36}
                color={COLORS.green}
              />
            </View>
            <Text style={styles.confirmedTitle}>Scan Booked</Text>
            <Text style={styles.confirmedSub}>
              Your scanner dispatch has been scheduled.
            </Text>

            <View style={styles.refPill}>
              <Text style={styles.refLabel}>REFERENCE ID</Text>
              <Text style={styles.refCode}>
                {lastBooking.bookingId || lastBooking._id}
              </Text>
            </View>

            <View style={styles.summaryRows}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryKey}>Clinic</Text>
                <Text style={styles.summaryVal}>
                  {lastBooking.clinicName || clinic.clinicName}
                </Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryKey}>Date & time</Text>
                <Text style={styles.summaryVal}>
                  {formatSummaryDateTime(
                    lastBooking.bookingDate || selectedDate,
                    lastBooking.bookingTime || selectedTime,
                  )}
                </Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryKey}>Scanner unit</Text>
                <Text style={styles.summaryVal}>
                  {lastBooking.scannerId || matchedDispatch.unitId}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={openMap}
              android_ripple={{ color: "rgba(91, 33, 182, 0.12)" }}
              style={styles.secondaryBtn}
            >
              <Ionicons
                name="navigate-outline"
                size={17}
                color={COLORS.purple}
              />
              <Text style={styles.secondaryBtnText}>View scanner location</Text>
            </Pressable>

            <Pressable
              onPress={() => router.replace("/(tabs)/bookings")}
              android_ripple={{ color: "rgba(255, 255, 255, 0.18)" }}
              style={[styles.confirmBtn, { marginTop: 10 }]}
            >
              <Text style={styles.confirmBtnText}>Go to My Bookings</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* =======================================================
     4-STEP BOOKING SCREEN
     ======================================================= */

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <View style={styles.topHeader}>
        <View style={styles.topHeaderInner}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={handleBack}
              accessibilityLabel="Back"
              android_ripple={{ color: "rgba(23, 23, 23, 0.08)" }}
              style={styles.headerIconBtn}
            >
              <Ionicons name="arrow-back" size={19} color={COLORS.text} />
            </Pressable>

            <View style={styles.headerTitleCol}>
              <Text style={styles.headerTitle}>Book a Scan</Text>
              <Text style={styles.headerSub}>Location → Details → Slot → Confirm</Text>
            </View>

            <Pressable
              onPress={handleRefresh}
              accessibilityLabel="Refresh availability"
              android_ripple={{ color: "rgba(91, 33, 182, 0.12)" }}
              style={[styles.headerIconBtn, styles.headerRefreshBtn]}
            >
              <Ionicons name="refresh" size={18} color={COLORS.purple} />
            </Pressable>
          </View>

          <View style={styles.progressBarsRow}>
            <View style={[styles.progressSeg, styles.progressSegPurple]} />
            <View style={[styles.progressSeg, styles.progressSegPurple]} />
            <View style={[styles.progressSeg, styles.progressSegPurple]} />
            <View style={[styles.progressSeg, styles.progressSegGold]} />
          </View>

          <View style={styles.progressLabelsRow}>
            <Text style={styles.progressStepActive}>1. Clinic</Text>
            <Text style={styles.progressStepActive}>2. Date</Text>
            <Text style={styles.progressStepActive}>3. Time</Text>
            <Text style={styles.progressStepGold}>4. Confirm</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.purple}
              colors={[COLORS.purple]}
            />
          }
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.pageContainer}>
            {/* STEP 1: CLINIC DETAILS */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>1. Clinic details</Text>
                <Pressable
                  onPress={handleOpenLocationPicker}
                  style={styles.pickMapChip}
                >
                  <Ionicons
                    name="location-outline"
                    size={13}
                    color={COLORS.purple}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.pickMapChipText}>Pick location</Text>
                </Pressable>
              </View>

              <FormField
                label="Clinic name"
                placeholder="Enter clinic name"
                value={clinic.clinicName}
                onChangeText={updateField("clinicName")}
                style={{ marginTop: 12 }}
              />

              <View style={styles.twoColRow}>
                <View style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
                  <FormField
                    label="Doctor name"
                    placeholder="Enter doctor name"
                    value={clinic.doctorName}
                    onChangeText={updateField("doctorName")}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <FormField
                    label="Phone"
                    placeholder="10-digit mobile"
                    keyboardType="phone-pad"
                    maxLength={15}
                    value={clinic.phone}
                    onChangeText={updateField("phone")}
                  />
                </View>
              </View>

              <View style={[styles.twoColRow, { marginTop: 12 }]}>
                <View style={{ flex: 1.45, minWidth: 0, marginRight: 10 }}>
                  <FormField
                    label="Address"
                    placeholder="Street & locality"
                    value={clinic.address}
                    onChangeText={updateField("address")}
                  />
                </View>
                <View style={{ flex: 0.85, minWidth: 0 }}>
                  <FormField
                    label="City"
                    placeholder="City"
                    value={clinic.city}
                    onChangeText={updateField("city")}
                  />
                </View>
              </View>
            </View>

            {/* STEP 2: SELECT DATE */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>2. Select date</Text>
                <Text style={styles.monthYearText}>{monthYearHeader}</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.datesRow}
              >
                {dates.map((d, idx) => (
                  <DateTile
                    key={d}
                    date={d}
                    isToday={idx === 0}
                    selected={d === selectedDate}
                    onPress={handleSelectDate}
                  />
                ))}
              </ScrollView>
            </View>

            {/* STEP 3: SELECT TIME SLOT */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>3. Select time slot</Text>
                <View style={styles.liveSlotsBadge}>
                  <Text style={styles.liveSlotsText}>Live slots</Text>
                </View>
              </View>

              <View style={styles.legendWrap}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.green }]} />
                  <Text style={styles.legendText}>Available</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.amber }]} />
                  <Text style={styles.legendText}>Queue +N</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.muted }]} />
                  <Text style={styles.legendText}>Passed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.purple }]} />
                  <Text style={styles.legendText}>Selected</Text>
                </View>
              </View>

              {loadingSlots ? (
                <View style={styles.slotsLoading}>
                  <ActivityIndicator size="small" color={COLORS.purple} />
                  <Text style={styles.slotsLoadingText}>
                    Checking live slot availability...
                  </Text>
                </View>
              ) : (
                <View style={styles.slotsGrid}>
                  {TIME_SLOTS.map((t) => (
                    <SlotTile
                      key={t}
                      time={t}
                      slot={slotStates[t]}
                      selected={selectedTime === t}
                      widthPct={slotWidthPct}
                      onPress={setSelectedTime}
                    />
                  ))}
                </View>
              )}

              <View style={styles.queueNoticeBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={17}
                  color={COLORS.amber}
                  style={{ marginTop: 1 }}
                />
                <Text style={styles.queueNoticeText}>
                  <Text style={styles.queueNoticeBold}>Queue +N: </Text>
                  Shown only when all scanners are booked in that window. Picking a
                  Queue slot reserves priority dispatch as soon as the previous
                  scan finishes (~15 mins).
                </Text>
              </View>
            </View>

            {/* STEP 4: GPS AUTO-MATCH BANNER */}
            <View style={styles.dispatchBanner}>
              <View style={styles.dispatchTopRow}>
                <View style={styles.gpsBadge}>
                  <Ionicons name="navigate-outline" size={12} color={COLORS.gold} />
                  <Text style={styles.gpsBadgeText}>GPS Auto-Match</Text>
                </View>
                <Text style={styles.dispatchDistance}>
                  {matchedDispatch.distanceText}
                </Text>
              </View>

              <Text style={styles.dispatchTitle}>
                Nearest open scanner matched to your GPS
              </Text>
              <Text style={styles.dispatchSub} numberOfLines={2}>
                Unit {matchedDispatch.unitId} · Operator {matchedDispatch.operator} ·{" "}
                {matchedDispatch.certified}
              </Text>
            </View>

            {/* BOOKING SUMMARY */}
            <View style={styles.card}>
              <Text style={styles.summaryHeading}>Booking summary</Text>

              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Clinic</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {clinic.clinicName || "Not entered"}
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Date &amp; time</Text>
                <Text style={styles.summaryDateHighlight} numberOfLines={1}>
                  {formatSummaryDateTime(selectedDate, selectedTime)}
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Scanner unit</Text>
                <Text style={styles.summaryValue} numberOfLines={1}>
                  {matchedDispatch.unitId} (Auto-assigned)
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomBar}>
        <SafeAreaView edges={["bottom"]} style={styles.bottomBarInner}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bottomSlotLabel}>Selected slot</Text>
            <Text style={styles.bottomSlotValue} numberOfLines={1}>
              {selectedTime
                ? `${formatShortDateWithDay(selectedDate)} · ${formatTime12(selectedTime)}`
                : "Select a time slot"}
            </Text>
          </View>

          <Pressable
            disabled={submitting}
            onPress={handleConfirmBooking}
            android_ripple={{ color: "rgba(255, 255, 255, 0.18)" }}
            style={[
              styles.confirmBtn,
              styles.bottomConfirmBtn,
              submitting && styles.confirmBtnDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.confirmBtnText}>Confirm &amp; Book</Text>
            )}
          </Pressable>
        </SafeAreaView>
      </View>
    </SafeAreaView>
  );
}

/* =========================================================
   STYLES
   ========================================================= */

const cardShadow = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  pageContainer: { width: "100%", maxWidth: 560, alignSelf: "center" },
  scrollContent: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 28 },
  onPurple: { color: COLORS.white },
  onPurpleSoft: { color: COLORS.lavenderText },
  topHeader: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  topHeaderInner: { width: "100%", maxWidth: 560, alignSelf: "center" },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRefreshBtn: { backgroundColor: COLORS.purpleSoft, borderColor: COLORS.purpleBorder },
  headerTitleCol: { alignItems: "center", flex: 1 },
  headerTitle: { color: COLORS.text, fontSize: 16.5, lineHeight: 21, letterSpacing: -0.3, ...T.extraBold },
  headerSub: { color: COLORS.textSecondary, fontSize: 11.5, lineHeight: 15, ...T.regular },
  progressBarsRow: { flexDirection: "row", marginTop: 12, marginHorizontal: -3 },
  progressSeg: { flex: 1, height: 3.5, borderRadius: 2, marginHorizontal: 3 },
  progressSegPurple: { backgroundColor: COLORS.purple },
  progressSegGold: { backgroundColor: COLORS.gold },
  progressLabelsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  progressStepActive: { color: COLORS.purple, fontSize: 11, ...T.bold },
  progressStepGold: { color: COLORS.goldIcon, fontSize: 11, ...T.bold },
  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    ...cardShadow,
  },
  cardHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { flexShrink: 1, minWidth: 0, color: COLORS.text, fontSize: 15.5, lineHeight: 21, letterSpacing: -0.2, ...T.extraBold },
  pickMapChip: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
    backgroundColor: COLORS.purpleSoft,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pickMapChipText: { color: COLORS.purple, fontSize: 11, ...T.bold },
  fieldLabel: { color: COLORS.text, fontSize: 12, marginBottom: 5, ...T.bold },
  fieldInput: {
    width: "100%",
    height: 44,
    minWidth: 0,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    paddingHorizontal: 12,
    paddingVertical: 0,
    textAlignVertical: "center",
    color: COLORS.text,
    fontSize: 13,
    ...T.medium,
  },
  twoColRow: { flexDirection: "row", marginTop: 10 },
  monthYearText: { color: COLORS.textSecondary, fontSize: 11.5, marginLeft: 8, ...T.medium },
  datesRow: { marginTop: 12, paddingRight: 4 },
  dateTile: {
    width: 60,
    height: 76,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  dateTileSelected: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  dateTopLabel: { color: COLORS.textSecondary, fontSize: 10.5, ...T.medium },
  dateDayNum: { color: COLORS.text, fontSize: 17, lineHeight: 22, marginTop: 2, ...T.extraBold },
  dateWeekday: { color: COLORS.textSecondary, fontSize: 10.5, marginTop: 1, ...T.medium },
  liveSlotsBadge: { backgroundColor: COLORS.greenSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginLeft: 8 },
  liveSlotsText: { color: COLORS.green, fontSize: 11, ...T.bold },
  legendWrap: { flexDirection: "row", flexWrap: "wrap", marginTop: 10, marginBottom: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", marginRight: 12, marginBottom: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  legendText: { color: COLORS.textSecondary, fontSize: 11, ...T.medium },
  slotsLoading: { paddingVertical: 28, alignItems: "center", justifyContent: "center" },
  slotsLoadingText: { color: COLORS.textSecondary, fontSize: 12, marginTop: 8, ...T.medium },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  slotTile: {
    height: 52,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  slotTileQueue: { backgroundColor: COLORS.amberSoft, borderColor: COLORS.goldBorder },
  slotTilePassed: { backgroundColor: COLORS.background, borderColor: COLORS.subtleBorder, opacity: 0.7 },
  slotTileSelected: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  slotTimeText: { color: COLORS.text, fontSize: 12.5, ...T.bold },
  slotStatusText: { fontSize: 10.5, marginTop: 1, ...T.semi },
  queueNoticeBox: {
    marginTop: 12,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 14,
    padding: 11,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  queueNoticeText: { flex: 1, minWidth: 0, color: COLORS.goldText, fontSize: 11, lineHeight: 16, marginLeft: 8, ...T.regular },
  queueNoticeBold: { ...T.bold },
  dispatchBanner: {
    backgroundColor: COLORS.purpleDark,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(245, 185, 63, 0.3)",
    marginBottom: 14,
    ...cardShadow,
  },
  dispatchTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  gpsBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  gpsBadgeText: { color: COLORS.gold, fontSize: 11, marginLeft: 5, ...T.bold },
  dispatchDistance: { color: COLORS.lavenderText, fontSize: 11.5, ...T.semi },
  dispatchTitle: { color: COLORS.white, fontSize: 15, lineHeight: 20, marginTop: 10, ...T.extraBold },
  dispatchSub: { color: COLORS.lavenderText, fontSize: 11.5, lineHeight: 16, marginTop: 3, ...T.regular },
  summaryHeading: { color: COLORS.text, fontSize: 14.5, marginBottom: 8, ...T.extraBold },
  summaryItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  summaryLabel: { color: COLORS.textSecondary, fontSize: 12.5, width: 88, flexShrink: 0, ...T.medium },
  summaryValue: { color: COLORS.text, fontSize: 12.5, flex: 1, minWidth: 0, marginLeft: 12, textAlign: "right", ...T.bold },
  summaryDateHighlight: { color: COLORS.purple, fontSize: 12.5, ...T.bold },
  summaryDivider: { height: 1, backgroundColor: COLORS.subtleBorder },
  bottomBar: { backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.border },
  bottomBarInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  bottomSlotLabel: { color: COLORS.textSecondary, fontSize: 11, ...T.medium },
  bottomSlotValue: { color: COLORS.text, fontSize: 13.5, marginTop: 1, ...T.extraBold },
  confirmBtn: {
    height: 48,
    minWidth: 142,
    paddingHorizontal: 14,
    borderRadius: 13,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
    ...cardShadow,
  },
  confirmBtnDisabled: { opacity: 0.65 },
  bottomConfirmBtn: { marginLeft: 12 },
  confirmBtnText: { color: COLORS.white, fontSize: 13.5, ...T.bold },
  confirmedWrap: { flexGrow: 1, justifyContent: "center", padding: 16 },
  confirmedCard: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: COLORS.white,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    alignItems: "center",
    ...cardShadow,
  },
  confirmedIconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.greenSoft, alignItems: "center", justifyContent: "center" },
  confirmedTitle: { color: COLORS.text, fontSize: 22, marginTop: 14, ...T.extraBold },
  confirmedSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4, textAlign: "center" },
  refPill: { marginTop: 16, backgroundColor: COLORS.purpleSoft, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center", width: "100%" },
  refLabel: { color: COLORS.purple, fontSize: 10.5, letterSpacing: 0.6, ...T.bold },
  refCode: { color: COLORS.purpleDark, fontSize: 16, marginTop: 2, ...T.extraBold },
  summaryRows: { width: "100%", marginTop: 16 },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  summaryKey: { color: COLORS.textSecondary, fontSize: 12.5, ...T.medium },
  summaryVal: { color: COLORS.text, fontSize: 12.5, textAlign: "right", flex: 1, minWidth: 0, marginLeft: 12, ...T.bold },
  secondaryBtn: {
    width: "100%",
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
    backgroundColor: COLORS.purpleSoft,
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: { color: COLORS.purple, fontSize: 13.5, marginLeft: 8, ...T.bold },
});