import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScannerLoader } from "../../components/ScannerLoader";
import { AppLogo } from "../../components/AppLogo";

import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from "@expo-google-fonts/poppins";

import {
  bookingApi,
  scannerApi,
  type Booking,
  type BookingTrack,
  type Scanner,
} from "../../services/api";

import LeafletTrackingMap from "../../components/LeafletTrackingMap.native";

/* =========================================================
   COLORS
========================================================= */

const PURPLE = "#230A43";
const PURPLE_DARK = "#1B0636";
const GREEN = "#159A62";
const BLUE = "#3978D8";
const RED = "#D94B63";

/* =========================================================
   HELPERS
========================================================= */

function distanceKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
) {
  const R = 6371;

  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDate(value?: string) {
  if (!value) return "Date not available";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* =========================================================
   STATUS HELPERS
========================================================= */

function getStatusTitle(status: string) {
  switch (status) {
    case "Pending":
      return "Booking Confirmed";
    case "Assigned":
      return "Scanner Assigned";
    case "On The Way":
      return "Scanner On The Way";
    case "Reached":
      return "Scanner Arrived";
    case "Completed":
      return "Scan Completed";
    case "Cancelled":
      return "Booking Cancelled";
    default:
      return "Booking Confirmed";
  }
}

function getStatusDescription(status: string) {
  switch (status) {
    case "Pending":
      return "Your booking has been received. We are assigning a scanner.";
    case "Assigned":
      return "A scanner and captain have been assigned to your booking.";
    case "On The Way":
      return "Your scanner captain is travelling to your clinic.";
    case "Reached":
      return "Your scanner captain has reached your clinic.";
    case "Completed":
      return "The scanning appointment has been completed.";
    case "Cancelled":
      return "This scanner booking has been cancelled.";
    default:
      return "Your scanner booking is being processed.";
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case "Cancelled":
      return RED;
    case "Completed":
      return GREEN;
    case "On The Way":
      return BLUE;
    case "Reached":
      return GREEN;
    case "Assigned":
      return PURPLE;
    default:
      return PURPLE;
  }
}

function getStatusBackgroundClass(status: string) {
  switch (status) {
    case "Cancelled":
      return "bg-red-50";
    case "Completed":
    case "Reached":
      return "bg-emerald-50";
    case "On The Way":
      return "bg-sky-50";
    case "Assigned":
      return "bg-purple-50";
    default:
      return "bg-[#FFF7E2]";
  }
}

/* =========================================================
   TRACKING SCREEN
========================================================= */

export default function TrackingScreen() {
  const params = useLocalSearchParams();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const bookingMongoId = String(params.bookingMongoId || "");
  const fallbackScannerId = String(params.scannerId || "");

  const [booking, setBooking] = useState<Booking | null>(null);
  const [scanner, setScanner] = useState<Scanner | null>(null);
  const [tracking, setTracking] = useState<BookingTrack | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState("");

  /* =========================================================
     LOAD TRACKING DATA
  ========================================================= */

  const loadTracking = useCallback(async () => {
    try {
      let currentBooking: Booking | null = null;

      if (bookingMongoId) {
        currentBooking = await bookingApi.getBookingById(bookingMongoId);
        setBooking(currentBooking);

        try {
          const liveTracking = await bookingApi.getTracking(bookingMongoId);
          setTracking(liveTracking);
          setBooking((current) =>
            current
              ? { ...current, status: liveTracking.status || current.status }
              : current,
          );
        } catch (trackingError) {
          console.warn("Live booking tracking unavailable:", trackingError);
        }
      }

      const scannerId = currentBooking?.scannerId || fallbackScannerId;

      if (scannerId) {
        const scanners = await scannerApi.getScanners();
        const currentScanner =
          scanners.find((item) => item.deviceId === scannerId) || null;
        setScanner(currentScanner);
      }

      setError("");
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Tracking loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load live scanner details.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bookingMongoId, fallbackScannerId]);

  /* =========================================================
     AUTO REFRESH
  ========================================================= */

  useEffect(() => {
    void Promise.resolve().then(() => loadTracking());

    const interval = setInterval(() => {
      void loadTracking();
    }, 12000);

    return () => clearInterval(interval);
  }, [loadTracking]);

  /* =========================================================
     STATUS
  ========================================================= */

  const status = String(booking?.status || "Pending");
  const statusTitle = getStatusTitle(status);
  const statusDescription = getStatusDescription(status);
  const statusColor = getStatusColor(status);
  const statusBackgroundClass = getStatusBackgroundClass(status);

  /* =========================================================
     LOCATION
  ========================================================= */

  const pickupLat =
    typeof tracking?.clinicLatitude === "number"
      ? tracking.clinicLatitude
      : Number(params.latitude || 0);
  const pickupLng =
    typeof tracking?.clinicLongitude === "number"
      ? tracking.clinicLongitude
      : Number(params.longitude || 0);

  const scannerLat =
    typeof tracking?.agentLatitude === "number"
      ? tracking.agentLatitude
      : Number(scanner?.latitude || 0);
  const scannerLng =
    typeof tracking?.agentLongitude === "number"
      ? tracking.agentLongitude
      : Number(scanner?.longitude || 0);

  /* =========================================================
     DISTANCE
  ========================================================= */

  const liveDistance = useMemo(() => {
    if (!pickupLat || !pickupLng || !scannerLat || !scannerLng) {
      return null;
    }

    return distanceKm(pickupLat, pickupLng, scannerLat, scannerLng);
  }, [pickupLat, pickupLng, scannerLat, scannerLng]);

  /* =========================================================
     ETA
  ========================================================= */

  const etaMinutes = useMemo(() => {
    const storedEta = Number(booking?.eta || 0);
    if (storedEta > 0) return Math.round(storedEta);

    const speed = Number(scanner?.speed || 0);
    if (liveDistance !== null && speed > 2) {
      return Math.max(1, Math.round((liveDistance / speed) * 60));
    }

    return null;
  }, [booking?.eta, scanner?.speed, liveDistance]);

  /* =========================================================
     CAPTAIN
  ========================================================= */

  const captainName =
    tracking?.assignedAgentName ||
    booking?.operatorName ||
    scanner?.operatorName ||
    "Scanner Captain";
  const captainPhone =
    tracking?.assignedAgentPhone ||
    booking?.operatorPhone ||
    scanner?.phone ||
    "";

  const scannerId = booking?.scannerId || fallbackScannerId;

  /* =========================================================
     WHATSAPP & CALL
  ========================================================= */

  const chatCaptain = async () => {
    if (!captainPhone) {
      Alert.alert(
        "Captain contact unavailable",
        "The captain's phone number has not been assigned yet.",
      );
      return;
    }

    const digits = captainPhone.replace(/\D/g, "");
    const whatsappNumber = digits.length === 10 ? `91${digits}` : digits;
    const whatsappUrl = `whatsapp://send?phone=${whatsappNumber}`;
    const webUrl = `https://wa.me/${whatsappNumber}`;

    try {
      if (await Linking.canOpenURL(whatsappUrl)) {
        await Linking.openURL(whatsappUrl);
      } else {
        await Linking.openURL(webUrl);
      }
    } catch {
      Alert.alert("Unable to open chat", "Please call the captain instead.");
    }
  };

  const callCaptain = async () => {
    if (!captainPhone) {
      Alert.alert(
        "Captain contact unavailable",
        "The captain's phone number has not been assigned yet.",
      );
      return;
    }

    try {
      await Linking.openURL(`tel:${captainPhone}`);
    } catch {
      Alert.alert("Unable to call", "Please try calling the captain manually.");
    }
  };

  /* =========================================================
     LOADING SCREEN
  ========================================================= */

  if (!fontsLoaded || loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F7F7F9]">
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />
        <View className="flex-1 items-center justify-center p-6">
          <ScannerLoader
            label="Loading your scanner tracking..."
            size={60}
            tintColor={PURPLE}
          />
        </View>
      </SafeAreaView>
    );
  }

  /* =========================================================
     MAIN SCREEN
  ========================================================= */

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* HEADER matching Profile rhythm */}
      <View className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-2">
        <Pressable
          onPress={() => router.back()}
          className="h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-100 bg-white active:opacity-90"
        >
          <Ionicons name="chevron-back" size={20} color={PURPLE_DARK} />
        </Pressable>

        <View className="min-w-0 flex-1">
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="text-[20px] font-extrabold tracking-tight text-slate-900"
          >
            Scanner Tracking
          </Text>
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="mt-0.5 text-xs text-slate-500"
          >
            {booking?.bookingId || "Digital Dental Designers"}
          </Text>
        </View>

        <View
          className={`shrink-0 flex-row items-center rounded-full border border-slate-100 px-3 py-1.5 ${
            status === "Cancelled" ? "bg-red-50" : "bg-white"
          }`}
        >
          <View
            style={{
              backgroundColor: status === "Cancelled" ? RED : GREEN,
            }}
            className="mr-1.5 h-2 w-2 rounded-full"
          />
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            style={{ color: status === "Cancelled" ? RED : GREEN }}
            className="text-xs font-semibold"
          >
            {status === "Cancelled" ? "CLOSED" : "LIVE"}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
      >
        <View className="mx-auto w-full max-w-[560px]">
          {/* STATUS CARD (flat soft-tinted card, no dark hero banner) */}
          <View
            style={{ borderColor: `${statusColor}33` }}
            className={`mt-2 flex-row items-center rounded-2xl border p-4 ${statusBackgroundClass}`}
          >
            <View
              style={{ backgroundColor: statusColor }}
              className="mr-3 h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <Ionicons
                name={status === "Cancelled" ? "alert" : "checkmark"}
                size={22}
                color="#FFFFFF"
              />
            </View>

            <View className="min-w-0 flex-1 pr-2">
              <Text
                maxFontSizeMultiplier={1.15}
                style={{ color: statusColor }}
                className="text-[15px] font-bold"
              >
                {statusTitle}
              </Text>
              <Text className="mt-0.5 text-xs leading-4 text-slate-600">
                {statusDescription}
              </Text>
              <Text className="mt-1 text-[11px] font-medium text-slate-500">
                {booking?.bookingId || "Scanner booking"}
              </Text>
            </View>

            <View className="shrink-0 items-end gap-1.5">
              {status === "On The Way" ? (
                <ScannerLoader
                  compact
                  label="En route"
                  size={20}
                  tintColor={PURPLE}
                />
              ) : null}

              <View
                style={{ backgroundColor: statusColor }}
                className="rounded-xl px-2.5 py-1.5"
              >
                <Text
                  maxFontSizeMultiplier={1.1}
                  numberOfLines={1}
                  className="text-[10px] font-bold text-white"
                >
                  {status === "Pending" ? "BOOKED" : status.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>

          {/* LIVE MAP */}
          {status !== "Completed" && status !== "Cancelled" ? (
            <>
              <Text
                maxFontSizeMultiplier={1.15}
                className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
              >
                Live dispatch map
              </Text>

              <View className="overflow-hidden rounded-2xl border border-slate-100 bg-white p-3.5">
                <View className="mb-2.5 flex-row items-center justify-between px-1">
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-bold text-slate-900">
                      Captain to your clinic
                    </Text>
                    <Text className="mt-0.5 text-xs text-slate-500">
                      {etaMinutes
                        ? `${etaMinutes} min estimated arrival`
                        : "Live location updating"}
                    </Text>
                  </View>
                  {liveDistance !== null ? (
                    <Text className="ml-2 text-sm font-extrabold text-[#230A43]">
                      {liveDistance.toFixed(1)} km
                    </Text>
                  ) : null}
                </View>

                <View className="h-[275px] overflow-hidden rounded-2xl bg-slate-100">
                  <LeafletTrackingMap
                    pickupLat={pickupLat}
                    pickupLng={pickupLng}
                    scannerLat={scannerLat}
                    scannerLng={scannerLng}
                  />
                </View>

                <View className="mt-3 flex-row items-center justify-between px-1">
                  <View className="flex-row items-center">
                    <View className="mr-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#230A43]" />
                    <Text className="text-[11px] text-slate-500">
                      Your clinic
                    </Text>
                  </View>

                  <View className="flex-row items-center">
                    <View className="mr-1.5 h-5 w-5 items-center justify-center rounded-full bg-[#E5B84B]">
                      <Text className="text-[10px] font-extrabold text-[#1B0636]">
                        ↗
                      </Text>
                    </View>
                    <Text className="text-[11px] text-slate-500">
                      Scanner captain
                    </Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const origin =
                      scannerLat && scannerLng
                        ? `${scannerLat},${scannerLng}`
                        : "";
                    const destination =
                      pickupLat && pickupLng
                        ? `${pickupLat},${pickupLng}`
                        : `${booking?.clinicName || ""} ${booking?.clinicAddress || ""}`.trim();
                    const url = `https://www.google.com/maps/dir/?api=1${origin ? `&origin=${encodeURIComponent(origin)}` : ""}&destination=${encodeURIComponent(destination)}`;
                    void Linking.openURL(url).catch((routeError) => {
                      Alert.alert(
                        "Route unavailable",
                        routeError instanceof Error
                          ? routeError.message
                          : "Unable to open Google Maps.",
                      );
                    });
                  }}
                  className="mt-3 h-11 items-center justify-center rounded-2xl bg-[#230A43] active:opacity-95"
                >
                  <Text className="text-xs font-bold text-white">
                    Track Route on Map
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}

          {/* SCANNER & CAPTAIN */}
          <Text
            maxFontSizeMultiplier={1.15}
            className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Scanner & captain
          </Text>

          <View className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
            <View className="flex-row items-center px-4 py-4">
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B0636]">
                <Text className="text-xs font-extrabold text-[#E5B84B]">
                  3D
                </Text>
              </View>

              <View className="ml-3 min-w-0 flex-1 pr-2">
                <Text className="text-sm font-bold text-slate-900">
                  Scanner
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-xs text-slate-500"
                >
                  {scannerId || "Scanner being assigned"}
                </Text>
              </View>

              <View
                className={`shrink-0 rounded-full px-3 py-1 ${statusBackgroundClass}`}
              >
                <Text
                  style={{ color: statusColor }}
                  className="text-xs font-bold"
                >
                  {status}
                </Text>
              </View>
            </View>

            <View className="ml-[68px] border-t border-slate-100" />

            <View className="flex-row flex-wrap px-4 py-3">
              <Detail
                label="Captain"
                value={
                  captainPhone
                    ? `${captainName} · ${captainPhone}`
                    : captainName
                }
              />
              <Detail
                label="Scanner location"
                value={scanner?.city || booking?.scannerLocation || "Updating"}
              />
              <Detail
                label="Battery"
                value={
                  scanner && typeof scanner.battery === "number"
                    ? `${Math.round(scanner.battery)}%`
                    : "Updating"
                }
              />
              <Detail
                label="Last update"
                value={
                  lastUpdated
                    ? lastUpdated.toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Updating"
                }
              />
            </View>

            {status !== "Completed" && status !== "Cancelled" ? (
              <View className="flex-row gap-2.5 border-t border-slate-100 px-4 py-3.5">
                <Pressable
                  onPress={() => void chatCaptain()}
                  className="h-11 flex-[1.6] flex-row items-center justify-center rounded-xl bg-[#230A43] active:opacity-95"
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text className="ml-2 text-xs font-bold text-white">
                    Chat with Captain
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void callCaptain()}
                  className="h-11 flex-1 flex-row items-center justify-center rounded-xl border border-[#230A43] bg-white active:opacity-95"
                >
                  <Ionicons name="call-outline" size={16} color={PURPLE} />
                  <Text className="ml-1.5 text-xs font-bold text-[#230A43]">
                    Phone
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* BOOKING DETAILS */}
          <Text
            maxFontSizeMultiplier={1.15}
            className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Booking details
          </Text>

          <View className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
            <View className="flex-row flex-wrap">
              <Detail
                label="Clinic"
                value={booking?.clinicName || String(params.clinicName || "Clinic")}
              />
              <Detail
                label="Visit"
                value={`${formatDate(
                  booking?.bookingDate || String(params.bookingDate || ""),
                )} • ${booking?.bookingTime || String(params.bookingTime || "")}`}
              />
              <Detail
                label="Patients"
                value={`${String(params.patientCount || "1")} patient${
                  String(params.patientCount || "1") === "1" ? "" : "s"
                }`}
              />
              <Detail
                label="Duration"
                value={
                  Number(params.durationHours || 1) >= 8
                    ? "Dedicated clinic day"
                    : `${String(params.durationHours || 1)} hour`
                }
              />
              {booking?.clinicAddress || params.clinicAddress ? (
                <View className="w-full py-2">
                  <Text className="text-[11px] text-slate-400">Pickup</Text>
                  <Text className="mt-0.5 text-xs font-semibold text-slate-900">
                    {booking?.clinicAddress || String(params.clinicAddress)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* CURRENT STATUS */}
          <Text
            maxFontSizeMultiplier={1.15}
            className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Current status
          </Text>

          <View
            style={{ borderColor: `${statusColor}33` }}
            className="flex-row items-center rounded-2xl border bg-white px-4 py-4"
          >
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50">
              <View
                style={{ backgroundColor: statusColor }}
                className="h-3 w-3 rounded-full"
              />
            </View>

            <View className="ml-3 min-w-0 flex-1">
              <Text
                style={{ color: statusColor }}
                className="text-sm font-bold"
              >
                {statusTitle}
              </Text>
              <Text className="mt-0.5 text-xs leading-5 text-slate-500">
                {statusDescription}
              </Text>
            </View>
          </View>

          {error ? (
            <View className="mt-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3">
              <Text className="text-xs font-bold text-[#D94B63]">
                Tracking update issue
              </Text>
              <Text className="mt-0.5 text-xs text-red-700">{error}</Text>
            </View>
          ) : null}

          <Text className="mt-5 text-center text-[11px] text-slate-400">
            Scanner location refreshes automatically every 12 seconds.
          </Text>

          <Pressable
            onPress={() => {
              setRefreshing(true);
              void loadTracking();
            }}
            className="mt-2 self-center px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#230A43]">
              {refreshing ? "Updating..." : "Refresh now"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.replace("/(tabs)/home")}
            className="mt-3 h-12 items-center justify-center rounded-2xl bg-[#230A43] active:opacity-95"
          >
            <Text className="text-sm font-bold text-white">Back to Home</Text>
          </Pressable>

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

/* =========================================================
   DETAIL COMPONENT
========================================================= */

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 py-2 pr-2.5">
      <Text className="text-[11px] text-slate-400">{label}</Text>
      <Text
        numberOfLines={2}
        className="mt-0.5 text-xs font-semibold text-slate-900"
      >
        {value}
      </Text>
    </View>
  );
}