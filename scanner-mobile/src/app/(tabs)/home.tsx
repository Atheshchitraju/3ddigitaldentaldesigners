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
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { AppLogo } from "../../components/AppLogo";
import { useAuth } from "../../services/AuthContext";
import {
  bookingApi,
  scannerApi,
  type Booking,
  type Scanner,
} from "../../services/api";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  gold: "#E5B84B",
  goldIcon: "#9A7314",
  text: "#171717",
  secondary: "#737373",
  border: "#E5E7EB",
  green: "#159A62",
  amber: "#B87D10",
};

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
  "18:00", "18:30", "19:00", "19:30",
];

const DAYS_TO_SHOW = 7;
const BOOKING_STORAGE_KEY = "@digital_dental_designers_booking_ids";

type ScreenMode = "home" | "booking" | "success";
type SlotState = "Available" | "Queue" | "Passed";
type Slot = { state: SlotState; queueCount: number };
type IoniconName = keyof typeof Ionicons.glyphMap;
type ClinicDetails = {
  clinicName: string;
  doctorName: string;
  phone: string;
  address: string;
  city: string;
};
type Coordinates = { latitude: number; longitude: number };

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

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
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

function formatLongDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTime12(time: string) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${pad(h % 12 || 12)}:${pad(m)} ${suffix}`;
}

const isActive = (b: Booking) =>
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

function SectionLabel({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="mb-2 mt-6 flex-row items-center justify-between px-1">
      <Text
        maxFontSizeMultiplier={1.15}
        className="text-xs font-bold uppercase tracking-wider text-slate-400"
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction}>
          <Text
            maxFontSizeMultiplier={1.15}
            className="text-xs font-semibold text-[#230A43]"
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const BookAScanCard = memo(function BookAScanCard({
  onPress,
  etaText = "Avg. arrival 18 mins",
}: {
  onPress: () => void;
  etaText?: string;
}) {
  return (
    <View className="relative overflow-hidden rounded-[28px] bg-[#1B0636] p-5">
      {/* Subtle card-inspired purple & gold chevron accents */}
      <View
        pointerEvents="none"
        className="absolute -left-8 -top-12 h-28 w-[125%] -rotate-6 bg-[#3A145C]/80"
      />
      <View
        pointerEvents="none"
        className="absolute -left-10 top-14 h-5 w-[72%] rotate-[16deg] bg-[#C59B27]/80"
      />
      <View
        pointerEvents="none"
        className="absolute -right-10 top-16 h-4 w-[58%] -rotate-[14deg] bg-[#E5B84B]/70"
      />
      <Text
        pointerEvents="none"
        className="absolute -bottom-6 right-1 text-[118px] font-black italic tracking-tighter text-[#E5B84B]/[0.07]"
      >
        3D
      </Text>

      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center rounded-full bg-[#FFF7E2] px-3.5 py-1.5">
          <Ionicons name="flash" size={14} color="#795B0A" />
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="ml-1.5 text-xs font-bold text-[#795B0A]"
          >
            {etaText}
          </Text>
        </View>
      </View>

      <Text
        maxFontSizeMultiplier={1.15}
        className="mt-4 text-2xl font-extrabold tracking-tight text-white"
      >
        Your scan. Your workflow.
      </Text>
      <Text
        maxFontSizeMultiplier={1.15}
        className="mt-1.5 text-[13.5px] leading-5 text-purple-100/90"
      >
        Book an on-demand intraoral scanner operator to your chair or lab bench.
      </Text>

      <Pressable
        onPress={onPress}
        className="mt-5 h-12 flex-row items-center justify-center rounded-2xl bg-white active:opacity-95"
      >
        <Ionicons name="add-circle-outline" size={20} color={COLORS.purpleDark} />
        <Text
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
          className="ml-2 text-sm font-extrabold text-[#1B0636]"
        >
          Book a Scan
        </Text>
      </Pressable>
    </View>
  );
});

const ModeTile = memo(function ModeTile({
  title,
  subtitle,
  iconName,
  tone,
  onPress,
}: {
  title: string;
  subtitle: string;
  iconName: IoniconName;
  tone: "purple" | "gold";
  onPress: () => void;
}) {
  const isGold = tone === "gold";
  return (
    <Pressable
      onPress={onPress}
      className="flex-1 min-w-0 rounded-2xl border border-slate-100 bg-white p-4"
    >
      <View className="flex-row items-center justify-between">
        <View
          className={`h-11 w-11 items-center justify-center rounded-xl ${
            isGold ? "bg-amber-50" : "bg-purple-50"
          }`}
        >
          <Ionicons
            name={iconName}
            size={21}
            color={isGold ? COLORS.goldIcon : COLORS.purple}
          />
        </View>
        <Ionicons name="chevron-forward" size={18} color="#A3A3A3" />
      </View>
      <Text
        maxFontSizeMultiplier={1.15}
        numberOfLines={1}
        className="mt-3.5 text-[15px] font-bold text-slate-900"
      >
        {title}
      </Text>
      <Text
        maxFontSizeMultiplier={1.15}
        numberOfLines={1}
        className="mt-0.5 text-xs text-slate-500"
      >
        {subtitle}
      </Text>
    </Pressable>
  );
});

function InputRow({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  keyboardType = "default",
  maxLength,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "phone-pad";
  maxLength?: number;
}) {
  return (
    <View className="mb-3">
      <Text className="mb-1.5 text-xs font-semibold text-slate-500">
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A3A3A3"
        keyboardType={keyboardType}
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? "top" : "center"}
        className={`w-full rounded-xl border border-slate-200 bg-[#F7F7F9] px-3.5 text-[13px] text-slate-900 ${
          multiline ? "h-20 py-2.5" : "h-12"
        }`}
      />
    </View>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between py-2">
      <Text className="w-24 shrink-0 text-xs font-medium text-slate-400">
        {label}
      </Text>
      <Text
        numberOfLines={2}
        className="flex-1 text-right text-[13px] font-semibold text-slate-900"
      >
        {value}
      </Text>
    </View>
  );
}

export default function HomeScreen() {
  const { status, user } = useAuth();
  const { width } = useWindowDimensions();
  const isStackModes = width < 340;

  const [mode, setMode] = useState<ScreenMode>("home");
  const [clinic, setClinic] = useState<ClinicDetails>({
    clinicName: "",
    doctorName: "",
    phone: "",
    address: "",
    city: "",
  });
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [scanners, setScanners] = useState<Scanner[]>([]);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locationLabel, setLocationLabel] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastBooking, setLastBooking] = useState<Booking | null>(null);

  const dates = useMemo(() => getDateList(), []);

  const updateClinic = useCallback(
    (key: keyof ClinicDetails) => (value: string) =>
      setClinic((prev) => ({ ...prev, [key]: value })),
    [],
  );

  const activeScannersCount = useMemo(
    () => scanners.filter((s) => s.status !== "Offline").length,
    [scanners],
  );

  const featuredScanner = useMemo(
    () => scanners.find((s) => s.status === "Available") || scanners[0] || null,
    [scanners],
  );

  const cityDisplay = user?.city || featuredScanner?.city || "Bengaluru";

  const getCurrentLocation = useCallback(
    async (options?: { silent?: boolean }) => {
      try {
        setLocationLoading(true);
        const { status: perm } = await Location.requestForegroundPermissionsAsync();
        if (perm !== Location.PermissionStatus.GRANTED) {
          setLocationLabel(user?.city || featuredScanner?.city || "Location off");
          if (!options?.silent) {
            Alert.alert(
              "Location Required",
              "Location access is required to find the nearest available scanner.",
            );
          }
          return null;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const coords = {
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        };
        setLocation(coords);

        try {
          const places = await Location.reverseGeocodeAsync(coords);
          const place = places[0];
          const parts = [
            place?.district || place?.subregion || place?.name,
            place?.city || place?.region,
          ].filter((p): p is string => Boolean(p && p.trim()));
          const unique = Array.from(new Set(parts));
          setLocationLabel(unique.length > 0 ? unique.join(", ") : cityDisplay);
        } catch {
          setLocationLabel(cityDisplay);
        }
        return coords;
      } catch (error) {
        console.error("Location error:", error);
        setLocationLabel(user?.city || featuredScanner?.city || "Set location");
        if (!options?.silent) {
          Alert.alert("Location Error", "Unable to get your current location.");
        }
        return null;
      } finally {
        setLocationLoading(false);
      }
    },
    [cityDisplay, featuredScanner?.city, user?.city],
  );

  const loadScanners = useCallback(async () => {
    try {
      const data = await scannerApi.getScanners();
      setScanners(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Scanner loading error:", error);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setLoadingSlots(true);
    try {
      const data = await bookingApi.getBookings({ date: selectedDate });
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setBookings([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadScanners();
    void getCurrentLocation({ silent: true });
  }, [loadScanners, getCurrentLocation]);

  useEffect(() => {
    if (mode === "booking") {
      void loadBookings();
    }
  }, [mode, loadBookings]);

  const refreshBookingData = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadBookings(),
        loadScanners(),
        getCurrentLocation({ silent: true }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadBookings, loadScanners, getCurrentLocation]);

  const slotStates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookings) {
      if (b.bookingDate === selectedDate && isActive(b)) {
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
        result[time] = { state: "Queue", queueCount: active };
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

  const validateClinic = () => {
    if (!clinic.clinicName.trim()) {
      Alert.alert("Clinic Name", "Please enter the clinic name.");
      return false;
    }
    if (!clinic.doctorName.trim()) {
      Alert.alert("Doctor Name", "Please enter the doctor name.");
      return false;
    }
    if (!clinic.phone.trim()) {
      Alert.alert("Phone Number", "Please enter the clinic phone number.");
      return false;
    }
    if (!clinic.address.trim()) {
      Alert.alert("Clinic Address", "Please enter the clinic address.");
      return false;
    }
    if (!clinic.city.trim()) {
      Alert.alert("City", "Please enter the city.");
      return false;
    }
    return true;
  };

  const handleBookScan = async () => {
    if (status !== "authenticated") {
      Alert.alert(
        "Sign in to book a scanner",
        "Create an account or sign in to reserve a scanner and manage your booking.",
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Sign in",
            onPress: () =>
              router.push({
                pathname: "/auth",
                params: { returnTo: "/location-picker" },
              }),
          },
        ],
      );
      return;
    }
    if (!validateClinic()) return;
    if (!selectedTime) {
      Alert.alert("Select Time", "Please select an available scanning time.");
      return;
    }

    setBookingLoading(true);
    try {
      const currentLocation = location ?? (await getCurrentLocation());
      if (!currentLocation) return;

      const [scannersRes, bookingsRes] = await Promise.allSettled([
        scannerApi.getScanners(),
        bookingApi.getBookings({ date: selectedDate }),
      ]);
      const latestScanners =
        scannersRes.status === "fulfilled" && Array.isArray(scannersRes.value)
          ? scannersRes.value
          : scanners;
      const latestBookings =
        bookingsRes.status === "fulfilled" && Array.isArray(bookingsRes.value)
          ? bookingsRes.value
          : bookings;

      setScanners(latestScanners);
      setBookings(latestBookings);

      const bookedIds = new Set(
        latestBookings
          .filter(
            (b) =>
              b.bookingDate === selectedDate &&
              b.bookingTime === selectedTime &&
              isActive(b) &&
              !!b.scannerId,
          )
          .map((b) => b.scannerId),
      );

      const nearest = latestScanners
        .filter(
          (s) =>
            !!s.deviceId &&
            typeof s.latitude === "number" &&
            typeof s.longitude === "number" &&
            s.latitude !== 0 &&
            s.longitude !== 0 &&
            !bookedIds.has(s.deviceId),
        )
        .map((scanner) => ({
          scanner,
          distance: getDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            scanner.latitude as number,
            scanner.longitude as number,
          ),
        }))
        .sort((a, b) => a.distance - b.distance)[0];

      if (!nearest) {
        Alert.alert(
          "No Scanner Available",
          "All scanners are occupied for this time slot. Choose another time.",
        );
        return;
      }

      const slot = slotStates[selectedTime];
      const created = await bookingApi.createBooking({
        clinicName: clinic.clinicName.trim(),
        clinicAddress: clinic.address.trim(),
        doctorName: clinic.doctorName.trim(),
        city: clinic.city.trim(),
        phone: clinic.phone.trim(),
        scannerId: nearest.scanner.deviceId,
        scannerLocation: nearest.scanner.city || nearest.scanner.branch || "",
        bookingDate: selectedDate,
        bookingTime: selectedTime,
        priority: "Normal",
        status: slot?.state === "Queue" ? "Pending" : "Assigned",
      });

      await saveBookingToHistory(created);
      setLastBooking(created);
      setMode("success");
    } catch (error: any) {
      Alert.alert("Booking Failed", error?.message || "Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  const openScannerMap = async (scannerId?: string) => {
    const scanner = scanners.find((s) => s.deviceId === scannerId);
    if (
      !scanner ||
      typeof scanner.latitude !== "number" ||
      typeof scanner.longitude !== "number"
    ) {
      Alert.alert("Location Unavailable", "Scanner location is not available.");
      return;
    }
    try {
      await Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${scanner.latitude},${scanner.longitude}`,
      );
    } catch {
      Alert.alert("Maps Error", "Unable to open Google Maps.");
    }
  };

  const goBook = useCallback(() => router.push("/location-picker"), []);
  const goBookings = useCallback(() => router.push("/(tabs)/bookings"), []);
  const goOrders = useCallback(() => router.push("/(tabs)/orders"), []);

  const dispatchPreviewDistance =
    location &&
    typeof featuredScanner?.latitude === "number" &&
    typeof featuredScanner.longitude === "number"
      ? `${getDistance(
          location.latitude,
          location.longitude,
          featuredScanner.latitude,
          featuredScanner.longitude,
        ).toFixed(1)} km away`
      : "GPS ready";

  if (mode === "booking") {
    return (
      <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top", "bottom"]}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

        <View className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-2">
          <Pressable
            onPress={() => setMode("home")}
            className="h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-100 bg-white"
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.purple} />
          </Pressable>
          <View className="min-w-0 flex-1 items-center">
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="text-lg font-extrabold text-slate-900"
            >
              Book a Scan
            </Text>
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="text-xs font-medium text-[#230A43]"
            >
              4-step quick booking
            </Text>
          </View>
          <Pressable
            onPress={() => void refreshBookingData()}
            className="h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-100 bg-white"
          >
            <Ionicons name="refresh" size={18} color={COLORS.purple} />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void refreshBookingData()}
                tintColor={COLORS.purple}
              />
            }
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
          >
            <View className="mx-auto w-full max-w-[560px]">
              {/* GPS */}
              <View className="flex-row items-center rounded-2xl border border-slate-100 bg-white px-4 py-4">
                <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
                  <Ionicons name="location-outline" size={20} color={COLORS.green} />
                </View>
                <View className="ml-3 min-w-0 flex-1">
                  <Text className="text-[11px] font-semibold text-slate-400">
                    Clinic GPS coordinates
                  </Text>
                  <Text numberOfLines={1} className="mt-0.5 text-[13px] font-semibold text-slate-900">
                    {location
                      ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
                      : locationLoading
                        ? "Finding your location..."
                        : "Location not set yet"}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void getCurrentLocation()}
                  className="ml-2 shrink-0 rounded-xl bg-purple-50 px-3 py-2"
                >
                  <Text className="text-xs font-semibold text-[#230A43]">Update</Text>
                </Pressable>
              </View>

              {/* Step 1 */}
              <SectionLabel title="1. Clinic details" />
              <View className="rounded-2xl border border-slate-100 bg-white p-4">
                <InputRow
                  label="Clinic name"
                  placeholder="Enter clinic or lab name"
                  value={clinic.clinicName}
                  onChangeText={updateClinic("clinicName")}
                />
                <View className="flex-row gap-2.5">
                  <View className="flex-1 min-w-0">
                    <InputRow
                      label="Doctor name"
                      placeholder="Doctor name"
                      value={clinic.doctorName}
                      onChangeText={updateClinic("doctorName")}
                    />
                  </View>
                  <View className="flex-1 min-w-0">
                    <InputRow
                      label="Phone"
                      placeholder="10-digit mobile"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={clinic.phone}
                      onChangeText={updateClinic("phone")}
                    />
                  </View>
                </View>
                <View className="flex-row gap-2.5">
                  <View className="flex-1 min-w-0">
                    <InputRow
                      label="Address"
                      placeholder="Street or suite"
                      multiline
                      value={clinic.address}
                      onChangeText={updateClinic("address")}
                    />
                  </View>
                  <View className="flex-1 min-w-0">
                    <InputRow
                      label="City"
                      placeholder="Enter city"
                      value={clinic.city}
                      onChangeText={updateClinic("city")}
                    />
                  </View>
                </View>
              </View>

              {/* Step 2 */}
              <SectionLabel title="2. Select date" />
              <View className="rounded-2xl border border-slate-100 bg-white p-4">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {dates.map((date, i) => {
                    const selected = date === selectedDate;
                    const d = new Date(`${date}T00:00:00`);
                    return (
                      <Pressable
                        key={date}
                        onPress={() => {
                          setSelectedDate(date);
                          setSelectedTime(null);
                        }}
                        className={`mr-2 h-24 w-[74px] items-center justify-center rounded-2xl border ${
                          selected
                            ? "border-[#230A43] bg-[#230A43]"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-medium ${
                            selected ? "text-purple-200" : "text-slate-400"
                          }`}
                        >
                          {i === 0 ? "Today" : d.toLocaleDateString("en-IN", { month: "short" })}
                        </Text>
                        <Text
                          className={`text-xl font-extrabold ${
                            selected ? "text-white" : "text-slate-900"
                          }`}
                        >
                          {pad(d.getDate())}
                        </Text>
                        <Text
                          className={`text-[11px] font-medium ${
                            selected ? "text-purple-200" : "text-slate-500"
                          }`}
                        >
                          {d.toLocaleDateString("en-IN", { weekday: "short" })}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Step 3 */}
              <SectionLabel title="3. Select time slot" />
              <View className="rounded-2xl border border-slate-100 bg-white p-4">
                {loadingSlots ? (
                  <View className="items-center py-8">
                    <ActivityIndicator color={COLORS.purple} />
                    <Text className="mt-2 text-xs text-slate-500">
                      Checking scanner availability...
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row flex-wrap justify-between gap-y-2">
                    {TIME_SLOTS.map((time) => {
                      const slot = slotStates[time];
                      const passed = slot.state === "Passed";
                      const selected = selectedTime === time;
                      return (
                        <Pressable
                          key={time}
                          disabled={passed}
                          onPress={() => setSelectedTime(time)}
                          className={`h-16 w-[31.8%] items-center justify-center rounded-2xl border ${
                            selected
                              ? "border-[#230A43] bg-[#230A43]"
                              : passed
                                ? "border-slate-100 bg-slate-50 opacity-50"
                                : slot.state === "Queue"
                                  ? "border-amber-200 bg-amber-50"
                                  : "border-slate-200 bg-white"
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              selected ? "text-white" : "text-slate-900"
                            }`}
                          >
                            {formatTime12(time)}
                          </Text>
                          <Text
                            className={`mt-0.5 text-[10px] font-semibold ${
                              selected
                                ? "text-[#E5B84B]"
                                : slot.state === "Available"
                                  ? "text-emerald-600"
                                  : "text-amber-700"
                            }`}
                          >
                            {selected
                              ? "Selected"
                              : slot.state === "Queue"
                                ? `Queue +${slot.queueCount}`
                                : slot.state}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Step 4 */}
              <SectionLabel title="4. Scanner dispatch" />
              <View className="rounded-[28px] bg-[#1B0636] p-5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center rounded-full bg-amber-400/15 px-3 py-1">
                    <Ionicons name="navigate-outline" size={13} color={COLORS.gold} />
                    <Text className="ml-1.5 text-[11px] font-semibold text-[#E5B84B]">
                      GPS Auto-Match
                    </Text>
                  </View>
                  <Text className="text-xs font-semibold text-[#E5B84B]">
                    {dispatchPreviewDistance}
                  </Text>
                </View>
                <Text className="mt-3.5 text-[15px] font-bold text-white">
                  Nearest open scanner matched to your GPS
                </Text>
                <Text className="mt-1.5 text-xs text-purple-100/80">
                  {featuredScanner
                    ? `Preview unit ${featuredScanner.deviceId} · ${featuredScanner.status}`
                    : "Scanner unit and operator assigned when booking is confirmed"}
                </Text>
              </View>

              {/* Summary */}
              <SectionLabel title="Appointment preview" />
              <View className="rounded-2xl border border-slate-100 bg-white p-4">
                <SummaryLine label="Clinic" value={clinic.clinicName || "Enter clinic name"} />
                <View className="border-t border-slate-100" />
                <SummaryLine
                  label="Date & time"
                  value={`${formatLongDate(selectedDate)} · ${
                    selectedTime ? formatTime12(selectedTime) : "Select a time"
                  }`}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <View className="border-t border-slate-100 bg-white px-4 py-3">
          <View className="mx-auto flex w-full max-w-[560px] flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-[10px] font-semibold text-[#230A43]">Selected slot</Text>
              <Text numberOfLines={1} className="text-xs font-medium text-slate-600">
                {selectedTime ? `${formatTime12(selectedTime)} · ${selectedDate}` : "Pick a time"}
              </Text>
            </View>
            <Pressable
              disabled={bookingLoading}
              onPress={() => void handleBookScan()}
              className="h-12 shrink-0 items-center justify-center rounded-2xl bg-[#230A43] px-5"
            >
              {bookingLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-xs font-bold text-white">Confirm & Book</Text>
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (mode === "success") {
    return (
      <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
          <View className="mx-auto w-full max-w-[560px] items-center pt-8">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
              <Ionicons name="checkmark" size={32} color={COLORS.green} />
            </View>
            <Text className="mt-4 text-2xl font-extrabold text-slate-900">Scan Booked</Text>
            <Text className="mt-1 text-center text-sm text-slate-500">
              Your scanner appointment has been created.
            </Text>

            {lastBooking ? (
              <View className="mt-5 w-full rounded-2xl border border-slate-100 bg-white p-4">
                <SummaryLine label="Reference" value={lastBooking.bookingId || lastBooking._id} />
                <View className="border-t border-slate-100" />
                <SummaryLine label="Clinic" value={lastBooking.clinicName || clinic.clinicName} />
                <View className="border-t border-slate-100" />
                <SummaryLine label="Scanner" value={lastBooking.scannerId || "Assigned"} />
              </View>
            ) : null}

            <Pressable
              onPress={() => void openScannerMap(lastBooking?.scannerId)}
              className="mt-5 h-12 w-full items-center justify-center rounded-2xl border border-[#230A43] bg-white"
            >
              <Text className="text-sm font-bold text-[#230A43]">View scanner location →</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setMode("home");
                setSelectedTime(null);
              }}
              className="mt-3 h-12 w-full items-center justify-center rounded-2xl bg-[#230A43]"
            >
              <Text className="text-sm font-bold text-white">Back to Home</Text>
            </Pressable>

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

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* Header matching Profile */}
      <View className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-2">
        <View className="flex-row items-center min-w-0 flex-1">
          <View className="h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
            <AppLogo size={42} />
          </View>
          <View className="ml-3 min-w-0 flex-1">
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="text-[22px] font-extrabold tracking-tight text-slate-900"
            >
              Digital Dental
            </Text>
            <Pressable
              onPress={() => void getCurrentLocation()}
              className="mt-0.5 flex-row items-center"
            >
              <Ionicons name="location-outline" size={13} color={COLORS.purple} />
              <Text
                maxFontSizeMultiplier={1.15}
                numberOfLines={1}
                className="ml-1 text-xs text-slate-500"
              >
                {locationLoading ? "Fetching location..." : locationLabel || cityDisplay}
              </Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={goOrders}
          className="shrink-0 flex-row items-center rounded-full border border-slate-100 bg-white px-3 py-1.5"
        >
          <View className="mr-1.5 h-2 w-2 rounded-full bg-[#159A62]" />
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="text-xs font-semibold text-[#159A62]"
          >
            {scanners.length > 0 ? `${activeScannersCount} online` : "Live fleet"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
      >
        <View className="mx-auto w-full max-w-[560px]">
          <BookAScanCard onPress={goBook} />

          <View className={`mt-3.5 gap-3 ${isStackModes ? "flex-col" : "flex-row"}`}>
            <ModeTile
              title="For Clinic"
              subtitle="Chairside scan"
              iconName="medkit-outline"
              tone="purple"
              onPress={goBook}
            />
            <ModeTile
              title="For Lab"
              subtitle="Model & cast scan"
              iconName="flask-outline"
              tone="gold"
              onPress={goBook}
            />
          </View>

          <SectionLabel
            title="Active booking"
            actionLabel="Track live"
            onAction={goBookings}
          />

          <View className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
            <Pressable onPress={goBookings} className="flex-row items-center px-4 py-4">
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50">
                <Ionicons name="scan-outline" size={21} color={COLORS.purple} />
              </View>
              <View className="ml-3 min-w-0 flex-1">
                <Text numberOfLines={1} className="text-[14px] font-semibold text-slate-900">
                  {featuredScanner ? `Unit ${featuredScanner.deviceId}` : "Unit BLR-04"}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-xs text-slate-500">
                  {featuredScanner?.city ? `${featuredScanner.city} · Live Slot Ready` : "Today, 02:30 PM"}
                </Text>
              </View>
              <View className="ml-2 shrink-0 rounded-full bg-purple-50 px-3 py-1">
                <Text numberOfLines={1} className="text-xs font-semibold text-[#230A43]">
                  {featuredScanner?.status || "On the way"}
                </Text>
              </View>
            </Pressable>

            <View className="ml-[68px] border-t border-slate-100" />

            <View className="flex-row items-center justify-between px-4 py-3.5">
              <Text numberOfLines={1} className="min-w-0 flex-1 text-xs font-medium text-slate-500">
                {featuredScanner?.battery !== undefined
                  ? `Battery ${featuredScanner.battery}% · ETA 12 mins`
                  : "1.8 km away · ETA 12 mins"}
              </Text>
              <Pressable
                onPress={() => {
                  if (featuredScanner?.phone) {
                    Linking.openURL(`tel:${featuredScanner.phone}`).catch(() => {});
                  } else {
                    goBookings();
                  }
                }}
                className="ml-3 shrink-0 flex-row items-center rounded-xl bg-[#230A43] px-4 py-2"
              >
                <Ionicons name="call" size={14} color="#FFFFFF" />
                <Text className="ml-1.5 text-xs font-semibold text-white">Call</Text>
              </Pressable>
            </View>
          </View>

          <SectionLabel title="Scanner network" />
          <Pressable
            onPress={goOrders}
            className="flex-row items-center rounded-2xl border border-slate-100 bg-white px-4 py-4"
          >
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50">
              <Ionicons name="git-network-outline" size={21} color={COLORS.purple} />
            </View>
            <View className="ml-3 min-w-0 flex-1">
              <Text numberOfLines={1} className="text-[14px] font-semibold text-slate-900">
                {scanners.length > 0 ? `${activeScannersCount} active units nearby` : "14 active units nearby"}
              </Text>
              <Text numberOfLines={1} className="mt-0.5 text-xs text-slate-500">
                {cityDisplay} service zone
              </Text>
            </View>
            <View className="ml-2 shrink-0 rounded-full bg-[#FFF7E2] px-3 py-1">
              <Text className="text-xs font-bold text-[#795B0A]">Live GPS</Text>
            </View>
          </Pressable>

          <SectionLabel title="Digital workflow" />
          <View className="flex-row gap-2.5">
            {[
              ["1. Scanning", "qr-code-outline", true],
              ["2. Design", "color-wand-outline", false],
              ["3. CAD/CAM", "construct-outline", false],
            ].map(([label, icon, active]) => (
              <View
                key={label as string}
                className={`flex-1 min-w-0 items-center rounded-2xl border py-3.5 ${
                  active
                    ? "border-purple-200 bg-purple-50"
                    : "border-slate-100 bg-white"
                }`}
              >
                <Ionicons
                  name={icon as IoniconName}
                  size={20}
                  color={label === "3. CAD/CAM" ? COLORS.goldIcon : COLORS.purple}
                />
                <Text numberOfLines={1} className="mt-1.5 text-xs font-semibold text-slate-900">
                  {label as string}
                </Text>
              </View>
            ))}
          </View>

          <View className="mt-4 flex-row items-center rounded-2xl border border-purple-100 bg-purple-50 px-4 py-4">
            <View className="min-w-0 flex-1 pr-3">
              <Text className="text-xs font-bold text-[#230A43]">Priority Lab Partner</Text>
              <Text className="mt-0.5 text-[15px] font-bold text-[#1B0636]">
                24-hour Zirconia crown turnaround
              </Text>
              <Text className="mt-0.5 text-xs text-slate-500">
                Zero impression trays. Direct STL upload.
              </Text>
            </View>
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50">
              <Ionicons name="checkmark-circle-outline" size={22} color={COLORS.goldIcon} />
            </View>
          </View>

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