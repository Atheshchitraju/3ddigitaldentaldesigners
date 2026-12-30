import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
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

const GOLD = "#E5B84B";
const GOLD_LIGHT = "#FFF7E6";
const PURPLE = "#230A43";
const PURPLE_DARK = "#1B0636";
const BG = "#FAF8F5";
const CARD = "#FFFFFF";
const TEXT = "#17131F";
const MUTED = "#6B6475";
const BORDER = "#E5DFD5";

const WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const SLOTS = [
  "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "01:00 PM",
  "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM",
];

const pad = (n: number) => String(n).padStart(2, "0");
const key = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function to24HourSlot(slot12: string) {
  const [timePart, period] = slot12.trim().split(" ");
  const [rawH, rawM] = timePart.split(":").map(Number);
  let h = rawH % 12;
  if (period === "PM") h += 12;
  return `${pad(h)}:${pad(rawM)}`;
}

function monthDays(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const result: (Date | null)[] = Array(offset).fill(null);

  for (let i = 1; i <= total; i++) {
    result.push(new Date(month.getFullYear(), month.getMonth(), i));
  }

  while (result.length % 7) result.push(null);
  return result;
}

export default function VisitTimeScreen() {
  const params = useLocalSearchParams();
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [month, setMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [date, setDate] = useState(today);
  const [time, setTime] = useState<string | null>(null);

  const patients = Number(params.patientCount || 1);
  const duration = Number(params.durationHours || 1);
  const price = patients <= 2 ? 499 : patients <= 4 ? 899 : 1499;

  const days = useMemo(() => monthDays(month), [month]);

  const previousMonth = () => {
    const next = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const current = new Date(today.getFullYear(), today.getMonth(), 1);
    if (next >= current) setMonth(next);
  };

  const nextMonth = () =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));

  const continueNext = () => {
    if (!time) {
      Alert.alert("Select a time", "Please choose an available visit time.");
      return;
    }

    router.push({
      pathname: "/booking/confirmation",
      params: {
        ...params,
        bookingDate: key(date),
        bookingTime: to24HourSlot(time),
        durationHours: String(duration),
        price: String(price),
      },
    });
  };

  if (!fontsLoaded) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Date & Visit Time</Text>
          <Text style={styles.subtitle}>Choose when the scanner should visit</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.summary}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Patients</Text>
            <Text style={styles.summaryValue}>{patients}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Visit duration</Text>
            <Text style={styles.summaryValue}>
              {duration >= 8 ? "Clinic day" : `${duration} hr`}
            </Text>
          </View>
        </View>

        <View style={styles.calendar}>
          <View style={styles.monthHeader}>
            <Pressable onPress={previousMonth} style={styles.monthButton}>
              <Text style={styles.arrow}>‹</Text>
            </Pressable>
            <Text style={styles.monthTitle}>
              {month.toLocaleDateString("en-IN", {
                month: "long",
                year: "numeric",
              })}
            </Text>
            <Pressable onPress={nextMonth} style={styles.monthButton}>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          </View>

          <View style={styles.week}>
            {WEEK.map((d) => (
              <Text key={d} style={styles.weekText}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {days.map((d, i) => {
              if (!d) return <View key={`empty-${i}`} style={styles.dayCell} />;

              const past = d < today;
              const selected = key(d) === key(date);

              return (
                <Pressable
                  key={key(d)}
                  disabled={past}
                  onPress={() => {
                    setDate(d);
                    setTime(null);
                  }}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.day,
                      selected && styles.daySelected,
                      past && styles.dayPast,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        selected && styles.dayTextSelected,
                        past && styles.dayTextPast,
                      ]}
                    >
                      {d.getDate()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.selectedBox}>
            <Text style={styles.selectedLabel}>Selected date</Text>
            <Text style={styles.selectedValue}>
              {date.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Available visit times</Text>
        <Text style={styles.sectionText}>
          Select a start time. Your visit duration is {duration}{" "}
          {duration === 1 ? "hour" : "hours"}.
        </Text>

        <View style={styles.slots}>
          {SLOTS.map((slot) => {
            const selected = slot === time;
            return (
              <Pressable
                key={slot}
                onPress={() => setTime(slot)}
                style={[styles.slot, selected && styles.slotSelected]}
              >
                <Text style={[styles.slotText, selected && styles.slotTextSelected]}>
                  {slot}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable onPress={() => router.back()} style={styles.backFooter}>
          <Text style={styles.backFooterText}>Back</Text>
        </Pressable>
        <Pressable onPress={continueNext} style={styles.next}>
          <Text style={styles.nextText}>Continue to Confirmation</Text>
        </Pressable>
      </View>
    </SafeAreaView>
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
  summary: { flexDirection: "row", gap: 10, marginBottom: 14 },
  summaryBox: {
    flex: 1,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 15,
    padding: 14,
  },
  summaryLabel: { fontFamily: "Poppins_400Regular", fontSize: 10, color: MUTED },
  summaryValue: { fontFamily: "Poppins_700Bold", fontSize: 18, color: PURPLE_DARK, marginTop: 2 },
  calendar: {
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 15,
  },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F6F0FA",
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: { fontFamily: "Poppins_400Regular", fontSize: 25, color: PURPLE_DARK },
  monthTitle: { fontFamily: "Poppins_700Bold", fontSize: 16, color: TEXT },
  week: { flexDirection: "row", marginTop: 17, marginBottom: 4 },
  weekText: { flex: 1, textAlign: "center", fontFamily: "Poppins_600SemiBold", fontSize: 9, color: MUTED },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.2857%", height: 46, alignItems: "center", justifyContent: "center" },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  daySelected: { backgroundColor: GOLD },
  dayPast: { opacity: 0.35 },
  dayText: { fontFamily: "Poppins_500Medium", fontSize: 12, color: TEXT },
  dayTextSelected: { fontFamily: "Poppins_700Bold", color: PURPLE_DARK },
  dayTextPast: { color: "#AAA3AB" },
  selectedBox: { backgroundColor: GOLD_LIGHT, borderRadius: 12, padding: 11, marginTop: 10 },
  selectedLabel: { fontFamily: "Poppins_400Regular", fontSize: 9, color: MUTED },
  selectedValue: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: PURPLE_DARK, marginTop: 2 },
  sectionTitle: { fontFamily: "Poppins_700Bold", fontSize: 17, color: TEXT, marginTop: 20 },
  sectionText: { fontFamily: "Poppins_400Regular", fontSize: 10, color: MUTED, marginTop: 3, marginBottom: 10 },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  slot: {
    width: "47.5%",
    minHeight: 48,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: CARD,
    alignItems: "center",
    justifyContent: "center",
  },
  slotSelected: { borderColor: GOLD, backgroundColor: GOLD_LIGHT },
  slotText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: TEXT },
  slotTextSelected: { color: PURPLE_DARK },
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
  backFooter: {
    flex: 1,
    height: 52,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  backFooterText: { fontFamily: "Poppins_600SemiBold", fontSize: 13, color: TEXT },
  next: {
    flex: 1.7,
    height: 52,
    backgroundColor: PURPLE,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  nextText: { fontFamily: "Poppins_600SemiBold", fontSize: 13, color: "#FFFFFF" },
});