import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from "@expo-google-fonts/poppins";

import { bookingApi } from "../../services/api";

const BOOKING_STORAGE_KEY = "@digital_dental_designers_booking_ids";
const GOLD = "#E5B84B";
const GOLD_LIGHT = "#FFF7E6";
const PURPLE = "#230A43";
const PURPLE_DARK = "#1B0636";
const BG = "#FAF8F5";
const CARD = "#FFFFFF";
const TEXT = "#17131F";
const MUTED = "#6B6475";
const BORDER = "#E5DFD5";

export default function ConfirmationScreen() {
  const params = useLocalSearchParams();
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const [creating, setCreating] = useState(false);

  if (!fontsLoaded) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const patientCount = String(params.patientCount || "1");
  const duration = String(params.durationHours || "1");
  const date = String(params.bookingDate || "");
  const time = String(params.bookingTime || "");
  const clinicName = String(params.clinicName || "").trim();
  const clinicAddress = String(params.clinicAddress || "").trim();
  const city = String(params.city || "").trim();
  const scannerId = String(params.scannerId || "").trim();
  const scannerDistance = Number(params.scannerDistance || 0);

  const formattedDate = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Not selected";

  const confirmBooking = async () => {
    if (creating) return;

    if (!scannerId) {
      Alert.alert(
        "Scanner not selected",
        "Please go back and select a scanner before confirming.",
      );
      return;
    }

    if (!date || !time) {
      Alert.alert(
        "Visit time missing",
        "Please go back and select the date and time.",
      );
      return;
    }

    try {
      setCreating(true);

      const lat = params.latitude ? Number(params.latitude) : NaN;
      const lng = params.longitude ? Number(params.longitude) : NaN;

      const booking = await bookingApi.createBooking({
        clinicName: clinicName || "Clinic",
        clinicAddress,
        doctorName: String(params.doctorName || "").trim(),
        city,
        phone: String(params.phone || "").trim(),
        scannerId,
        scannerLocation: city,
        bookingDate: date,
        bookingTime: time,
        priority: "Normal",
        status: "Assigned",
        ...(!Number.isNaN(lat) && lat !== 0 ? { clinicLatitude: lat } : {}),
        ...(!Number.isNaN(lng) && lng !== 0 ? { clinicLongitude: lng } : {}),
      });

      try {
        const existingRaw = await AsyncStorage.getItem(BOOKING_STORAGE_KEY);
        let existingBookings: { id: string; bookingId?: string }[] = [];

        if (existingRaw) {
          try {
            const parsed = JSON.parse(existingRaw);
            if (Array.isArray(parsed)) {
              existingBookings = parsed.filter(
                (item) => item && typeof item.id === "string",
              );
            }
          } catch {
            existingBookings = [];
          }
        }

        if (!existingBookings.some((item) => item.id === booking._id)) {
          existingBookings.unshift({
            id: booking._id,
            bookingId: booking.bookingId,
          });
        }

        await AsyncStorage.setItem(
          BOOKING_STORAGE_KEY,
          JSON.stringify(existingBookings),
        );
      } catch (storageError) {
        console.error("Unable to save booking history:", storageError);
      }

      router.replace({
        pathname: "/booking/tracking",
        params: {
          bookingMongoId: booking._id,
          bookingId: booking.bookingId || "",
          scannerId: booking.scannerId || scannerId,
          latitude: String(params.latitude || ""),
          longitude: String(params.longitude || ""),
          scannerDistance: String(scannerDistance || 0),
          clinicName: clinicName || "Clinic",
          clinicAddress,
          city,
          patientCount,
          durationHours: duration,
          bookingDate: date,
          bookingTime: time,
        },
      });
    } catch (error) {
      Alert.alert(
        "Booking could not be confirmed",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back} disabled={creating}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Confirm your booking</Text>
          <Text style={styles.subtitle}>Review everything before confirming</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.confirmCard}>
          <View style={styles.checkCircle}>
            <Text style={styles.check}>✓</Text>
          </View>
          <Text style={styles.confirmTitle}>Ready to confirm</Text>
          <Text style={styles.confirmText}>
            No payment is required on this screen. Confirming creates the scanner booking and
            immediately opens live tracking.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Visit details</Text>
          <Row label="Patients" value={patientCount} />
          <Row
            label="Duration"
            value={Number(duration) >= 8 ? "Dedicated clinic day" : `${duration} hour`}
          />
          <Row label="Date" value={formattedDate} />
          <Row label="Start time" value={time || "Not selected"} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Clinic / pickup</Text>
          <Text style={styles.locationName}>{clinicName || "Not entered"}</Text>
          {!!clinicAddress && <Text style={styles.locationText}>{clinicAddress}</Text>}
          {!!city && <Text style={styles.locationText}>{city}</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Scanner selected</Text>
          <View style={styles.scannerRow}>
            <View style={styles.scannerIcon}>
              <Text style={styles.scannerIconText}>3D</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.scannerName}>{scannerId || "Not selected"}</Text>
              <Text style={styles.scannerSub}>
                {scannerDistance > 0
                  ? `${scannerDistance.toFixed(1)} km from pickup`
                  : "Location available"}
              </Text>
            </View>
            <View style={styles.bookedBadge}>
              <Text style={styles.bookedText}>READY</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable onPress={() => router.back()} style={styles.backButton} disabled={creating}>
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Pressable
          onPress={confirmBooking}
          style={[styles.next, creating && styles.nextDisabled]}
          disabled={creating}
        >
          {creating ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.nextText}>Confirm & Track Scanner</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: BG },
  safe: { flex: 1, backgroundColor: BG },
  header: {
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F6F0FA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  backText: { fontFamily: "Poppins_400Regular", fontSize: 30, color: PURPLE_DARK },
  title: { fontFamily: "Poppins_700Bold", fontSize: 19, color: TEXT },
  subtitle: { fontFamily: "Poppins_400Regular", fontSize: 11, color: MUTED },
  content: { padding: 16, paddingBottom: 120 },
  confirmCard: {
    backgroundColor: GOLD_LIGHT,
    borderWidth: 1,
    borderColor: GOLD,
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    marginBottom: 14,
  },
  checkCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  check: { fontFamily: "Poppins_700Bold", fontSize: 26, color: PURPLE_DARK },
  confirmTitle: { fontFamily: "Poppins_700Bold", fontSize: 19, color: PURPLE_DARK, marginTop: 8 },
  confirmText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 17,
    color: MUTED,
    textAlign: "center",
    marginTop: 4,
  },
  card: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  cardTitle: { fontFamily: "Poppins_700Bold", fontSize: 15, color: TEXT, marginBottom: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 14, marginTop: 11 },
  label: { fontFamily: "Poppins_400Regular", fontSize: 11, color: MUTED, flex: 1 },
  value: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: TEXT,
    flex: 1.5,
    textAlign: "right",
  },
  locationName: { fontFamily: "Poppins_600SemiBold", fontSize: 13, color: PURPLE_DARK },
  locationText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 17,
    color: MUTED,
    marginTop: 3,
  },
  scannerRow: { flexDirection: "row", alignItems: "center" },
  scannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: PURPLE_DARK,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  scannerIconText: { fontFamily: "Poppins_700Bold", fontSize: 12, color: GOLD },
  scannerName: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: TEXT },
  scannerSub: { fontFamily: "Poppins_400Regular", fontSize: 10, color: MUTED, marginTop: 2 },
  bookedBadge: {
    backgroundColor: "#E8F7F0",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  bookedText: { fontFamily: "Poppins_700Bold", fontSize: 8, color: "#159A62" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    backgroundColor: CARD,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: "row",
    gap: 10,
  },
  backButton: {
    flex: 1,
    height: 52,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonText: { fontFamily: "Poppins_600SemiBold", fontSize: 13, color: TEXT },
  next: {
    flex: 1.9,
    height: 52,
    backgroundColor: PURPLE,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  nextDisabled: { opacity: 0.65 },
  nextText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: "#FFFFFF" },
});