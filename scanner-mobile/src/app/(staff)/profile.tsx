import { router } from "expo-router";
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppLogo } from "../../components/AppLogo";
import { useStaffAuth } from "../../services/StaffAuthContext";

export default function StaffProfileScreen() {
  const { status, staffType, profile, signOut } = useStaffAuth();

  if (status === "loading") {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.scroll}>
          <View style={styles.staffHeader}>
            <AppLogo size={36} />
            <Text style={styles.title}>Staff Profile</Text>
          </View>
          <Text style={styles.value}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const handleSignOut = async () => {
    await signOut();
    router.replace("/signin");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.scroll}>
        <View style={styles.staffHeader}>
          <AppLogo size={36} />
          <Text style={styles.title}>Staff Profile</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Account type</Text>
          <Text style={styles.value}>
            {staffType === "admin" ? "Admin" : "Employee"}
          </Text>

          {profile?.name ? (
            <>
              <Text style={styles.label}>Name</Text>
              <Text style={styles.value}>{profile.name}</Text>
            </>
          ) : null}

          {profile?.employeeId ? (
            <>
              <Text style={styles.label}>Employee ID</Text>
              <Text style={styles.value}>{profile.employeeId}</Text>
            </>
          ) : null}

          {profile?.department ? (
            <>
              <Text style={styles.label}>Department</Text>
              <Text style={styles.value}>{profile.department}</Text>
            </>
          ) : null}

          {profile?.email ? (
            <>
              <Text style={styles.label}>Email</Text>
              <Text style={styles.value}>{profile.email}</Text>
            </>
          ) : null}
        </View>

        <Pressable style={styles.signOutButton} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F7F9" },
  scroll: { paddingHorizontal: 18, paddingTop: 18 },
  staffHeader: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  title: { color: "#230A43", fontSize: 24, fontWeight: "900", marginLeft: 10 },
  card: {
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    padding: 18,
  },
  label: {
    color: "#665F73",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 14,
  },
  value: {
    color: "#230A43",
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },
  signOutButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#230A43",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  signOutText: { color: "#E5B84B", fontSize: 16, fontWeight: "900" },
});
