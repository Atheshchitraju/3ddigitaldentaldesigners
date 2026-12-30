import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from "@expo-google-fonts/poppins";

type ScanType = "CROWN & BRIDGE" | "IMPLANT" | "ALIGNER SCAN" | "DENTURE" | "NOT SURE / OTHER";

type Patient = {
  id: string;
  name: string;
  clinicPatientId: string;
  scanType: ScanType;
  implantCount: string;
  implantSystem: string;
  workflow: string;
  requiredComponent: string;
  platformSize: string;
  implantNotes: string;
  scanBodySource: string;
};

const GOLD = "#E5B84B";
const GOLD_LIGHT = "#FFF7E6";
const PURPLE = "#230A43";
const PURPLE_DARK = "#1B0636";
const BG = "#FAF8F5";
const CARD = "#FFFFFF";
const TEXT = "#17131F";
const MUTED = "#6B6475";
const BORDER = "#E5DFD5";

const SCANS = [
  ["CROWN & BRIDGE", "Single-unit and restorative prosthetic scans."],
  ["IMPLANT", "Implant cases with scan-body and system details."],
  ["ALIGNER SCAN", "Digital scan for an aligner treatment workflow."],
  ["DENTURE", "Full or partial denture scan requests."],
  ["NOT SURE / OTHER", "Operations can confirm the correct workflow before the visit."],
] as const;

const newPatient = (id: string): Patient => ({
  id,
  name: "",
  clinicPatientId: "",
  scanType: "CROWN & BRIDGE",
  implantCount: "1",
  implantSystem: "",
  workflow: "Single implant",
  requiredComponent: "",
  platformSize: "",
  implantNotes: "",
  scanBodySource: "Not sure — Operations must confirm",
});

export default function PatientsScreen() {
  const params = useLocalSearchParams();
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const [patients, setPatients] = useState<Patient[]>([newPatient("1")]);

  const durationHours = useMemo(() => {
    if (patients.length <= 2) return 1;
    if (patients.length <= 4) return 2;
    return 8;
  }, [patients.length]);

  const update = (id: string, changes: Partial<Patient>) =>
    setPatients((list) => list.map((p) => (p.id === id ? { ...p, ...changes } : p)));

  const addPatient = () => {
    if (patients.length >= 12) {
      Alert.alert("Maximum patients", "You can add up to 12 patients.");
      return;
    }
    setPatients((list) => [...list, newPatient(Date.now().toString())]);
  };

  const removePatient = (id: string) => {
    if (patients.length === 1) {
      Alert.alert("At least one patient", "A booking must contain at least one patient.");
      return;
    }

    Alert.alert("Remove patient?", "This patient will be removed from this booking.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => setPatients((list) => list.filter((patient) => patient.id !== id)),
      },
    ]);
  };

  const continueNext = () => {
    const badImplant = patients.find(
      (p) => p.scanType === "IMPLANT" && (!p.implantSystem.trim() || !p.implantNotes.trim()),
    );

    if (badImplant) {
      Alert.alert(
        "Implant details required",
        'Enter the implant system and notes. If unknown, enter "Not sure".',
      );
      return;
    }

    router.push({
      pathname: "/booking/visit-time",
      params: {
        ...params,
        patients: JSON.stringify(patients),
        patientCount: String(patients.length),
        durationHours: String(durationHours),
      },
    });
  };

  if (!fontsLoaded)
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Patients in this booking</Text>
            <Text style={styles.subtitle}>Add each patient and their scan type</Text>
          </View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.intro}>
            <Text style={styles.heading}>Patients in this booking</Text>
            <Text style={styles.body}>
              Add each patient and their scan type. Up to two patients at this clinic share one
              1-hour visit; adding the second patient does not increase the visit time. Three to
              four patients reserve two consecutive hours, and seven or more reserve a dedicated
              clinic day.
            </Text>

            <View style={styles.actionRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{patients.length} of 12</Text>
              </View>
              <Pressable onPress={addPatient} style={styles.add}>
                <Text style={styles.addText}>+ Add patient</Text>
              </Pressable>
            </View>
          </View>

          {patients.map((patient, index) => (
            <View key={patient.id} style={styles.card}>
              <View style={styles.patientHeaderRow}>
                <Text style={styles.patientTitle}>Patient {index + 1}</Text>
                {patients.length > 1 && (
                  <Pressable
                    onPress={() => removePatient(patient.id)}
                    style={styles.removePatientButton}
                    hitSlop={8}
                  >
                    <Text style={styles.removePatientText}>Remove</Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.body}>
                Patient name and clinic patient ID are optional during booking. The operator must
                record one before scanning.
              </Text>

              <View style={styles.field}>
                <Text style={styles.label}>Patient name (optional)</Text>
                <Text style={styles.helper}>
                  Leave blank if the operator should ask at the visit
                </Text>
                <TextInput
                  value={patient.name}
                  onChangeText={(v) => update(patient.id, { name: v })}
                  placeholder="Full name"
                  placeholderTextColor="#8A8292"
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Clinic patient ID (optional)</Text>
                <Text style={styles.helper}>You can also leave this blank</Text>
                <TextInput
                  value={patient.clinicPatientId}
                  onChangeText={(v) => update(patient.id, { clinicPatientId: v })}
                  placeholder="Clinic internal ID"
                  placeholderTextColor="#8A8292"
                  style={styles.input}
                />
              </View>

              {!patient.name.trim() && !patient.clinicPatientId.trim() && (
                <View style={styles.info}>
                  <Text style={styles.infoText}>
                    No patient details yet — you can continue. The operator will record them before
                    scanning.
                  </Text>
                </View>
              )}

              <Text style={styles.section}>Scan required</Text>

              {SCANS.map(([name, description]) => {
                const selected = patient.scanType === name;
                return (
                  <Pressable
                    key={name}
                    onPress={() => update(patient.id, { scanType: name as ScanType })}
                    style={[styles.scan, selected && styles.scanSelected]}
                  >
                    <View style={styles.scanTop}>
                      <Text style={[styles.scanName, selected && styles.purple]}>{name}</Text>
                      {selected && (
                        <View style={styles.check}>
                          <Text style={styles.checkText}>✓</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.scanDescription}>{description}</Text>
                  </Pressable>
                );
              })}

              {patient.scanType === "IMPLANT" && (
                <View style={styles.implant}>
                  <Text style={styles.implantTitle}>Implant details</Text>
                  <Text style={styles.body}>
                    Confirm the implant system, restorative workflow, platform/size, and scan-body
                    source for every implant.
                  </Text>

                  <View style={styles.warning}>
                    <Text style={styles.warningTitle}>
                      Confirm from the clinic record — do not guess
                    </Text>
                    <Text style={styles.warningText}>
                      • Confirm the exact implant manufacturer and system.{"\n"}• Confirm
                      single/multiple or full-mouth multi-unit workflow.{"\n"}• Confirm the
                      connection platform or scan-body size.{"\n"}• Confirm whether Medax or the
                      clinic supplies the scan body.
                    </Text>
                    <Text style={styles.warningText}>
                      If the clinic is unsure, enter “Not sure” plus everything known in Notes and
                      choose “Not sure — Operations must confirm”.
                    </Text>
                  </View>

                  <Text style={styles.section}>Implant Count</Text>
                  <Text style={styles.helper}>Use a quick preset or enter the exact number.</Text>

                  <View style={styles.presets}>
                    {["1", "2", "4", "6"].map((n) => {
                      const selected = patient.implantCount === n;
                      return (
                        <Pressable
                          key={n}
                          onPress={() => update(patient.id, { implantCount: n })}
                          style={[styles.preset, selected && styles.presetSelected]}
                        >
                          <Text style={[styles.presetText, selected && styles.purple]}>{n}</Text>
                        </Pressable>
                      );
                    })}
                    <TextInput
                      value={
                        ["1", "2", "4", "6"].includes(patient.implantCount)
                          ? ""
                          : patient.implantCount
                      }
                      onChangeText={(v) =>
                        update(patient.id, {
                          implantCount: v.replace(/[^0-9]/g, ""),
                        })
                      }
                      keyboardType="number-pad"
                      placeholder="Custom"
                      placeholderTextColor="#8A8292"
                      style={styles.custom}
                    />
                  </View>

                  <Text style={styles.implantNumber}>Implant #1</Text>

                  <Text style={styles.label}>Implant System</Text>
                  <Text style={styles.helper}>
                    Use the implant manufacturer/system from the clinic record— not the crown
                    material or lab name.
                  </Text>
                  <TextInput
                    value={patient.implantSystem}
                    onChangeText={(v) => update(patient.id, { implantSystem: v })}
                    placeholder="e.g. Nobel Biocare, Straumann"
                    placeholderTextColor="#8A8292"
                    style={styles.input}
                  />

                  <Text style={styles.label}>Workflow</Text>
                  {["Single implant", "Multiple implants", "Full-mouth multi-unit"].map(
                    (workflow) => {
                      const selected = patient.workflow === workflow;
                      return (
                        <Pressable
                          key={workflow}
                          onPress={() => update(patient.id, { workflow })}
                          style={[styles.radio, selected && styles.radioSelected]}
                        >
                          <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                            {selected && <View style={styles.radioInner} />}
                          </View>
                          <Text style={styles.radioText}>{workflow}</Text>
                        </Pressable>
                      );
                    },
                  )}

                  <Text style={styles.label}>Required Component</Text>
                  <TextInput
                    value={patient.requiredComponent}
                    onChangeText={(v) => update(patient.id, { requiredComponent: v })}
                    placeholder="Scan body / other"
                    placeholderTextColor="#8A8292"
                    style={styles.input}
                  />

                  <Text style={styles.label}>Platform / Size</Text>
                  <Text style={styles.helper}>
                    Live availability applies when Medax supplies the scan body. Unconfigured stock
                    is confirmed by Operations.
                  </Text>
                  <TextInput
                    value={patient.platformSize}
                    onChangeText={(v) => update(patient.id, { platformSize: v })}
                    placeholder="Enter platform or scan-body size"
                    placeholderTextColor="#8A8292"
                    style={styles.input}
                  />

                  <Text style={styles.label}>Implant notes / missing information</Text>
                  <TextInput
                    value={patient.implantNotes}
                    onChangeText={(v) => update(patient.id, { implantNotes: v.slice(0, 250) })}
                    multiline
                    maxLength={250}
                    textAlignVertical="top"
                    placeholder='Required before continuing: identify the system or write "Not sure".'
                    placeholderTextColor="#8A8292"
                    style={[styles.input, styles.notes]}
                  />
                  <Text style={styles.counter}>{patient.implantNotes.length} / 250 characters</Text>

                  <Text style={styles.label}>Scan Body Source</Text>

                  {[
                    "Medax provides scan body",
                    "Clinic provides own scan body",
                    "Not sure — Operations must confirm",
                  ].map((source) => {
                    const selected = patient.scanBodySource === source;
                    return (
                      <Pressable
                        key={source}
                        onPress={() => update(patient.id, { scanBodySource: source })}
                        style={[styles.source, selected && styles.sourceSelected]}
                      >
                        <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                          {selected && <View style={styles.radioInner} />}
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.sourceTitle}>{source}</Text>
                          <Text style={styles.sourceDescription}>
                            {source === "Medax provides scan body"
                              ? "Ops confirms inventory and applies the scan-body component fee."
                              : source === "Clinic provides own scan body"
                                ? "No Medax scan-body component fee is added."
                                : "Operations will confirm the scan-body source before assignment."}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ))}

          <View style={styles.duration}>
            <Text style={styles.durationTitle}>Visit duration</Text>
            <Text style={styles.durationValue}>
              {patients.length >= 7
                ? "Dedicated clinic day"
                : `${durationHours} hour${durationHours > 1 ? "s" : ""}`}
            </Text>
            <Text style={styles.durationText}>
              1–2 patients: 1 hour{"\n"}
              3–4 patients: 2 consecutive hours{"\n"}
              7+ patients: dedicated clinic day
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable onPress={() => router.back()} style={styles.backFooter}>
            <Text style={styles.backFooterText}>Back</Text>
          </Pressable>
          <Pressable onPress={continueNext} style={styles.next}>
            <Text style={styles.nextText}>Next: Choose Visit Time</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  content: { padding: 16, paddingBottom: 125 },
  intro: {
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    marginBottom: 16,
  },
  heading: { fontFamily: "Poppins_700Bold", fontSize: 20, color: TEXT },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 19,
    color: MUTED,
    marginTop: 5,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
  },
  badge: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  badgeText: { fontFamily: "Poppins_600SemiBold", fontSize: 11, color: PURPLE_DARK },
  add: {
    backgroundColor: GOLD_LIGHT,
    borderWidth: 1,
    borderColor: GOLD,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: PURPLE_DARK },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    marginBottom: 16,
  },
  patientHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  removePatientButton: {
    borderWidth: 1,
    borderColor: "#E6B6BE",
    backgroundColor: "#FFF4F5",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  removePatientText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    color: "#B4233D",
  },
  patientTitle: { fontFamily: "Poppins_700Bold", fontSize: 18, color: TEXT },
  field: { marginTop: 12 },
  label: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: TEXT, marginBottom: 3 },
  helper: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    lineHeight: 16,
    color: MUTED,
    marginBottom: 6,
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 11,
    backgroundColor: "#FFFEFC",
    paddingHorizontal: 12,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: TEXT,
  },
  info: { backgroundColor: "#F7F4EF", borderRadius: 10, padding: 10, marginTop: 10 },
  infoText: { fontFamily: "Poppins_400Regular", fontSize: 10, lineHeight: 16, color: MUTED },
  section: {
    fontFamily: "Poppins_700Bold",
    fontSize: 14,
    color: TEXT,
    marginTop: 18,
    marginBottom: 9,
  },
  scan: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    padding: 13,
    backgroundColor: "#FFFEFC",
    marginBottom: 8,
  },
  scanSelected: { borderColor: GOLD, backgroundColor: GOLD_LIGHT },
  scanTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  scanName: { fontFamily: "Poppins_700Bold", fontSize: 13, color: TEXT, flex: 1 },
  purple: { color: PURPLE_DARK },
  scanDescription: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    lineHeight: 16,
    color: MUTED,
    marginTop: 5,
  },
  check: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: { fontFamily: "Poppins_700Bold", color: PURPLE_DARK },
  implant: {
    backgroundColor: "#FBF9FF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8DDF0",
    padding: 14,
    marginTop: 10,
  },
  implantTitle: { fontFamily: "Poppins_700Bold", fontSize: 17, color: PURPLE_DARK },
  warning: {
    backgroundColor: "#FFF9E8",
    borderWidth: 1,
    borderColor: "#F0D58A",
    borderRadius: 12,
    padding: 11,
    marginTop: 12,
  },
  warningTitle: { fontFamily: "Poppins_700Bold", fontSize: 11, color: PURPLE_DARK },
  warningText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    lineHeight: 17,
    color: "#64552D",
    marginTop: 7,
  },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  preset: {
    width: 43,
    height: 43,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  presetSelected: { borderColor: GOLD, backgroundColor: GOLD_LIGHT },
  presetText: { fontFamily: "Poppins_600SemiBold", color: TEXT, fontSize: 12 },
  custom: {
    width: 85,
    height: 43,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 9,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
  },
  implantNumber: { fontFamily: "Poppins_700Bold", color: PURPLE_DARK, fontSize: 13, marginTop: 17 },
  radio: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 11,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7,
  },
  radioSelected: { borderColor: GOLD, backgroundColor: GOLD_LIGHT },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#B7AFBA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  radioOuterSelected: { borderColor: PURPLE },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: PURPLE },
  radioText: { fontFamily: "Poppins_500Medium", fontSize: 12, color: TEXT },
  notes: { height: 100, paddingTop: 12, textAlignVertical: "top" },
  counter: {
    fontFamily: "Poppins_400Regular",
    fontSize: 9,
    color: MUTED,
    textAlign: "right",
    marginTop: 3,
  },
  source: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 11,
    flexDirection: "row",
    marginTop: 7,
  },
  sourceSelected: { borderColor: GOLD, backgroundColor: GOLD_LIGHT },
  sourceTitle: { fontFamily: "Poppins_600SemiBold", fontSize: 11, color: TEXT },
  sourceDescription: {
    fontFamily: "Poppins_400Regular",
    fontSize: 9,
    lineHeight: 15,
    color: MUTED,
    marginTop: 2,
  },
  duration: {
    backgroundColor: "#F6F0FA",
    borderWidth: 1,
    borderColor: "#E8DDF0",
    borderRadius: 16,
    padding: 16,
  },
  durationTitle: { fontFamily: "Poppins_700Bold", fontSize: 14, color: PURPLE_DARK },
  durationValue: { fontFamily: "Poppins_700Bold", fontSize: 19, color: PURPLE, marginTop: 3 },
  durationText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    lineHeight: 17,
    color: MUTED,
    marginTop: 6,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    paddingBottom: Platform.OS === "ios" ? 22 : 12,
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
