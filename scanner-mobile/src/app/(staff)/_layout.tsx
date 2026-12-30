import { Ionicons } from "@expo/vector-icons";
import { Tabs, router, useSegments } from "expo-router";
import { useEffect } from "react";
import { useStaffAuth } from "../../services/StaffAuthContext";

export default function StaffLayout() {
  const { status, staffType } = useStaffAuth();
  const segments = useSegments();

  useEffect(() => {
    if (status === "loading") return;

    if (status !== "authenticated") {
      return;
    }

    const current = segments[1];
    if (current === "profile") return;

    if (staffType === "employee" && current === "admin-dashboard") {
      router.replace("/(staff)/employee-dashboard");
    }
    if (staffType === "admin" && current === "employee-dashboard") {
      router.replace("/(staff)/admin-dashboard");
    }
  }, [segments, staffType, status]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#230A43",
        tabBarInactiveTintColor: "#665F73",
        tabBarStyle: {
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E5DFEC",
        },
      }}
    >
      <Tabs.Screen
        name="employee-dashboard"
        options={{
          href: staffType === "employee" ? undefined : null,
          title: "Work",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="construct-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="admin-dashboard"
        options={{
          href: staffType === "admin" ? undefined : null,
          title: "Orders",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="clipboard-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="agent-dashboard"
        options={{
          href: null,
          title: "Scanner Agent",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: staffType ? undefined : null,
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
