import { Text, View } from "react-native";
import "../../global.css";
import { Stack, router, useSegments } from "expo-router";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "../services/AuthContext";
import { StaffAuthProvider, useStaffAuth } from "../services/StaffAuthContext";
import { hasCompletedOnboarding } from "../services/onboardingStorage";
import { getCurrentActiveLocalAgent } from "../services/scannerAgentsStore";
import {
  configureForegroundNotifications,
  subscribeToNotificationTaps,
} from "../services/notifications";

function ProtectedNavigation() {
  const { status } = useAuth();
  const { status: staffStatus, staffType } = useStaffAuth();
  const segments = useSegments();

  useEffect(() => {
    configureForegroundNotifications();
    return subscribeToNotificationTaps();
  }, []);

  useEffect(() => {
    if (status === "loading" || staffStatus === "loading") return;

    let active = true;
    const first = segments[0];
    const atOnboarding = !first;
    const atAuth =
      first === "auth" ||
      first === "signin" ||
      first === "register" ||
      first === "reset-password";
    const atStaff = first === "(staff)";
    const requiresAuth =
      first === "location-picker" ||
      first === "booking" ||
      (first === "(tabs)" &&
        (segments[1] === "bookings" || segments[1] === "profile"));

    hasCompletedOnboarding()
      .then(async (onboardingComplete) => {
        if (!active) return;

        if (staffStatus === "authenticated") {
          if (staffType === "employee") {
            if (
              atStaff &&
              segments[1] !== "employee-dashboard" &&
              segments[1] !== "profile"
            ) {
              router.replace("/(staff)/employee-dashboard");
            } else if (!atStaff) {
              router.replace("/(staff)/employee-dashboard");
            }
          } else if (staffType === "admin") {
            if (
              atStaff &&
              segments[1] !== "admin-dashboard" &&
              segments[1] !== "profile"
            ) {
              router.replace("/(staff)/admin-dashboard");
            } else if (!atStaff) {
              router.replace("/(staff)/admin-dashboard");
            }
          }
          return;
        }

        if (status !== "authenticated") {
          try {
            const localAgent = await getCurrentActiveLocalAgent();
            if (!active) return;
            if (localAgent) {
              if (!atStaff || segments[1] !== "agent-dashboard") {
                router.replace("/(staff)/agent-dashboard");
              }
              return;
            }
          } catch (error) {
            console.error("Unable to restore local Scanner Agent session:", error);
          }
        }

        if (status === "authenticated") {
          if (atOnboarding || atAuth) {
            router.replace("/(tabs)/home");
          }
          return;
        }

        if (atStaff) {
          router.replace("/signin");
          return;
        }

        if (!onboardingComplete) {
          if (!atOnboarding) router.replace("/");
          return;
        }

        if (atOnboarding) {
          router.replace("/auth");
          return;
        }

        if (requiresAuth) {
          const returnTo = "/" + segments.join("/");
          router.replace({
            pathname: "/auth",
            params: { returnTo },
          });
        }
      })
      .catch((error: unknown) => {
        console.error("Unable to check onboarding before navigation:", error);
        if (active && !atOnboarding) {
          router.replace("/");
        }
      });

    return () => {
      active = false;
    };
  }, [segments, staffStatus, staffType, status]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StaffAuthProvider>
        <ProtectedNavigation />
      </StaffAuthProvider>
    </AuthProvider>
  );
}
export function ErrorBoundary({ error }: { error: Error }) {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        padding: 24,
        backgroundColor: "#1B0636",
      }}
    >
      <Text
        style={{
          color: "#FFFFFF",
          fontSize: 18,
          fontWeight: "700",
          marginBottom: 8,
        }}
      >
        Startup Error
      </Text>
      <Text style={{ color: "#E9D5FF", fontSize: 14 }}>
        {error.message || String(error)}
      </Text>
    </View>
  );
}