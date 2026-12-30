import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

export type StaffType = "admin" | "employee";

const STAFF_TYPE_KEY = "staff_type";
const STAFF_TOKEN_KEY = "staff_token";
const STAFF_PROFILE_KEY = "staff_employee_profile";

async function setValue(key: string, value: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getValue(key: string) {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function removeValue(key: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export interface StaffProfile {
  id?: string;
  employeeId?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: "Admin" | "Employee";
  department?: "Designer" | "Printer" | "Metalist" | "Ceramist" | "QC" | "Dispatch";
  status?: "Active" | "Inactive";
  workingStatus?: "Available" | "Busy" | "Leave";
}

export const staffAuthStorage = {
  async saveSession(
    staffType: StaffType,
    token: string,
    profile: StaffProfile | null = null,
  ) {
    await setValue(STAFF_TYPE_KEY, staffType);
    await setValue(STAFF_TOKEN_KEY, token);
    if (profile) {
      await setValue(STAFF_PROFILE_KEY, JSON.stringify(profile));
    } else {
      await removeValue(STAFF_PROFILE_KEY);
    }
  },

  async getStaffType() {
    const value = await getValue(STAFF_TYPE_KEY);
    return value === "admin" || value === "employee" ? value : null;
  },

  async getToken() {
    return getValue(STAFF_TOKEN_KEY);
  },

  async getProfile(): Promise<StaffProfile | null> {
    const value = await getValue(STAFF_PROFILE_KEY);
    if (!value) return null;
    try {
      return JSON.parse(value) as StaffProfile;
    } catch {
      return null;
    }
  },

  async clearSession() {
    await Promise.all([
      removeValue(STAFF_TYPE_KEY),
      removeValue(STAFF_TOKEN_KEY),
      removeValue(STAFF_PROFILE_KEY),
    ]);
  },
};
