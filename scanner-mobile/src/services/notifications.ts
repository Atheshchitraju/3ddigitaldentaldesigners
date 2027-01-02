import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { API_BASE_URL } from "./api";
import { fetchWithTimeout } from "./http";

const PUSH_TOKEN_KEY = "@ddd_expo_push_token";

export type PushRole = "customer" | "admin" | "agent";

type NotificationPayloadData = {
  type?: string;
  id?: string;
  bookingId?: string;
  orderId?: string;
};

let foregroundHandlerConfigured = false;
let handledInitialResponse = false;

export function configureForegroundNotifications(): void {
  if (foregroundHandlerConfigured) return;
  foregroundHandlerConfigured = true;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch (error) {
    console.warn("Expo foreground notification setup skipped:", error);
  }
}

export async function getOrCreateExpoPushToken(): Promise<string | null> {
  try {
    configureForegroundNotifications();

    if (Platform.OS === "android") {
      await Promise.all([
        Notifications.setNotificationChannelAsync("scanner-bookings", {
          name: "Scanner bookings",
          importance: Notifications.AndroidImportance.HIGH,
        }),
        Notifications.setNotificationChannelAsync("scanner-dispatch", {
          name: "Scanner dispatch",
          importance: Notifications.AndroidImportance.MAX,
        }),
        Notifications.setNotificationChannelAsync("order-updates", {
          name: "Order updates",
          importance: Notifications.AndroidImportance.HIGH,
        }),
      ]);
    }

    if (!Device.isDevice) {
      return null;
    }

    const permission = await Notifications.getPermissionsAsync();
    let granted = permission.granted;
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }
    if (!granted) return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    const result = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    await AsyncStorage.setItem(PUSH_TOKEN_KEY, result.data);
    return result.data;
  } catch (error) {
    console.warn("Expo push token unavailable:", error);
    return null;
  }
}

async function getSavedPushToken(): Promise<string | null> {
  const saved = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  return saved || (await getOrCreateExpoPushToken());
}

export async function registerPushToken(
  role: PushRole,
  authToken?: string,
  userId?: string,
): Promise<void> {
  try {
    const token = await getOrCreateExpoPushToken();
    if (!token) return;

    await fetchWithTimeout(`${API_BASE_URL}/notifications/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        token,
        platform: Platform.OS,
        role,
        ...(userId ? { userId } : {}),
      }),
    });
  } catch (error) {
    console.warn("Push token registration failed:", error);
  }
}

export async function unregisterPushToken(
  role: PushRole,
  authToken?: string,
  userId?: string,
): Promise<void> {
  try {
    const token = await getSavedPushToken();
    if (!token) return;

    await fetchWithTimeout(`${API_BASE_URL}/notifications/unregister`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        token,
        role,
        ...(userId ? { userId } : {}),
      }),
    });
  } catch (error) {
    console.warn("Push token unregister failed:", error);
  } finally {
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY).catch(() => undefined);
  }
}

function navigateFromNotificationData(data?: NotificationPayloadData): void {
  if (!data?.type) return;

  if (data.type === "booking") {
    const id = data.bookingId || data.id;
    router.push(
      id
        ? { pathname: "/booking/tracking", params: { id } }
        : "/booking/tracking",
    );
    return;
  }

  if (data.type === "order") {
    const id = data.orderId || data.id;
    if (id) {
      router.push({ pathname: "/order/[id]", params: { id } });
    }
  }
}

export function subscribeToNotificationTaps(): () => void {
  const handleResponse = (response: Notifications.NotificationResponse) => {
    try {
      const data = response.notification.request.content.data as
        | NotificationPayloadData
        | undefined;
      navigateFromNotificationData(data);
    } catch (error) {
      console.warn("Notification tap navigation failed:", error);
    }
  };

  if (!handledInitialResponse) {
    handledInitialResponse = true;
    Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse) {
          handleResponse(lastResponse);
        }
      })
      .catch((error) => {
        console.warn("Initial notification response unavailable:", error);
      });
  }

  try {
    const subscription =
      Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => {
      subscription.remove();
    };
  } catch (error) {
    console.warn("Notification tap listener setup failed:", error);
    return () => {};
  }
}