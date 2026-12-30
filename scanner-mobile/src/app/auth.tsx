import { Ionicons } from "@expo/vector-icons";
import {
  router,
  useLocalSearchParams,
} from "expo-router";
import {
  Alert,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../services/AuthContext";
import { resetOnboarding } from "../services/onboardingStorage";
import { AppLogo } from "../components/AppLogo";

export default function AuthScreen() {
  const params = useLocalSearchParams<{
    returnTo?: string;
  }>();

  const returnTo =
    typeof params.returnTo === "string"
      ? params.returnTo
      : "/(tabs)/home";

  const goToSignIn = () => {
    router.push({
      pathname: "/signin",
      params: {
        returnTo,
      },
    });
  };

  const goToRegister = () => {
    router.push({
      pathname: "/register",
      params: {
        returnTo,
      },
    });
  };

  const handleReplayOnboarding = async () => {
    try {
      await resetOnboarding();
      router.replace("/");
    } catch (error) {
      console.error("Unable to reset onboarding:", error);
      Alert.alert("Unable to replay onboarding", "Please try again.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />

      <View className="flex-1 px-6">

        {/* Logo */}

        <View className="items-center pt-16">
          <AppLogo size={118} />

          <Text className="mt-4 text-sm font-bold tracking-wide text-purple-800">
            CLINICS & DENTAL LABS · INDIA
          </Text>

          <Text className="mt-5 text-center text-base leading-6 text-slate-500">
            Sign in with your email and password to book and manage your
            {"\n"}
            dental scanner visits.
          </Text>

        </View>

        {/* Authentication */}

        <View className="mt-auto pb-8">

          <Pressable
            className="h-14 flex-row items-center justify-center rounded-2xl bg-purple-800"
            onPress={goToSignIn}
          >
            <Ionicons
              name="log-in-outline"
              size={21}
              color="white"
            />

            <Text className="ml-2 text-base font-bold text-white">
              Sign In
            </Text>
          </Pressable>

          {/* Register */}

          <Pressable
            className="mt-3 h-14 items-center justify-center rounded-2xl border border-purple-800"
            onPress={goToRegister}
          >
            <Text className="text-base font-bold text-purple-800">
              Create Account
            </Text>
          </Pressable>

          {/* Terms */}

          <Text className="mt-6 text-center text-xs leading-5 text-slate-400">
            By continuing, you agree to our Terms of Service
            {"\n"}
            and Privacy Policy.
          </Text>

          <Pressable
            onPress={handleReplayOnboarding}
            style={styles.replayButton}
            accessibilityRole="button"
          >
            <Text style={styles.replayText}>Replay onboarding</Text>
          </Pressable>

        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  replayButton: {
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  replayText: {
    color: "#737373",
    fontSize: 11,
    fontWeight: "600",
  },
});