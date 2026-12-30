import { Ionicons } from "@expo/vector-icons";

import {
  router,
  useLocalSearchParams,
} from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";

import { ApiRequestError, authApi } from "../services/api";
import { useAuth } from "../services/AuthContext";
import { staffApi, StaffApiError } from "../services/staffApi";
import { useStaffAuth } from "../services/StaffAuthContext";
import { AppLogo } from "../components/AppLogo";
import {
  authenticateLocalAgent,
  clearCurrentLocalAgentId,
  saveCurrentLocalAgentId,
} from "../services/scannerAgentsStore";
import { registerPushToken } from "../services/notifications";

export default function SignInScreen() {
  const { signIn, signOut: signOutCustomer } = useAuth();
  const { signIn: signInStaff, signOut: signOutStaff } = useStaffAuth();
  const params = useLocalSearchParams<{
    returnTo?: string;
  }>();

  const returnTo =
    typeof params.returnTo === "string"
      ? params.returnTo
      : "/(tabs)/home";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const getReturnRoute = () => {
    if (
      returnTo &&
      returnTo.startsWith("/")
    ) {
      return returnTo;
    }

    return "/(tabs)/home";
  };

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      Alert.alert(
        "Missing details",
        "Please enter your email and password.",
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Invalid email", "Enter a valid email address.");
      return;
    }

    try {
      setLoading(true);
      const normalizedEmail = email.trim().toLowerCase();

      const localAgent = await authenticateLocalAgent(normalizedEmail, password);
      if (localAgent) {
        await saveCurrentLocalAgentId(localAgent.id);
        await signOutCustomer();
        await signOutStaff();
        void registerPushToken("agent", undefined, localAgent.id);
        router.replace("/(staff)/agent-dashboard");
        return;
      }

      await clearCurrentLocalAgentId();

      try {
        const response = await authApi.login(normalizedEmail, password);
        await signOutStaff();
        await signIn(response.token, response.user);
        router.replace(getReturnRoute() as never);
        return;
      } catch (customerError) {
        if (
          !(customerError instanceof ApiRequestError) ||
          customerError.status !== 401
        ) {
          throw customerError;
        }
      }

      try {
        const response = await staffApi.employeeLogin(normalizedEmail, password);
        await signOutCustomer();
        await signInStaff("employee", response.token, response.employee);
        router.replace("/(staff)/employee-dashboard");
        return;
      } catch (employeeError) {
        if (
          !(employeeError instanceof StaffApiError) ||
          employeeError.status !== 401
        ) {
          throw employeeError;
        }
      }

      const adminResponse = await staffApi.adminLogin(normalizedEmail, password);
      await signOutCustomer();
      await signInStaff("admin", adminResponse.token, {
        role: "Admin",
        email: normalizedEmail,
        name: "Admin",
      });
      router.replace("/(staff)/admin-dashboard");
    } catch (error) {
      console.error(
        "Login error:",
        error,
      );

      Alert.alert(
        "Sign in failed",
        error instanceof Error
          ? error.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    router.push({
      pathname: "/reset-password",
      params: { email },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />

      <View className="flex-1 px-6">

        <Pressable
          className="mt-4 h-10 w-10 items-center justify-center rounded-full bg-slate-100"
          onPress={() => router.back()}
          disabled={loading}
        >
          <Ionicons
            name="arrow-back"
            size={21}
            color="#0F172A"
          />
        </Pressable>

        <View className="mt-5">
          <View className="flex-row items-center">
            <AppLogo size={36} />
            <View className="ml-3 flex-1">
              <Text className="text-base font-bold text-slate-900">
                Digital Dental Designers
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                Clinics &amp; Dental Labs · India
              </Text>
            </View>
          </View>
        </View>

        <View className="mt-8">

          <Text className="text-2xl font-bold text-slate-900">
            Sign in with your email
          </Text>

          <Text className="mt-2 text-base text-slate-500">
            Sign in with your email and password. Mobile OTP sign-in is not
            supported by the current account service.
          </Text>

        </View>

        <View className="mt-10">

          <Text className="mb-2 text-sm font-semibold text-slate-700">
            Email
          </Text>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email"
            placeholderTextColor="#94A3B8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="username"
            autoComplete="email"
            editable={!loading}
            className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
          />

          <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
            Password
          </Text>

          <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-2">
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showPassword}
              textContentType="password"
              autoComplete="current-password"
              editable={!loading}
              className="flex-1 text-base text-slate-900"
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              disabled={loading}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? "Hide password" : "Show password"
              }
              className="h-10 w-10 items-center justify-center rounded-xl"
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color="#64748B"
              />
            </Pressable>
          </View>

          <Pressable
            className="mt-3 self-end"
            disabled={loading}
            onPress={handleForgotPassword}
          >
            <Text className="font-semibold text-purple-800">
              Forgot password?
            </Text>
          </Pressable>

        </View>

        <Pressable
          className="mt-8 h-14 items-center justify-center rounded-2xl bg-purple-800"
          onPress={handleSignIn}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-base font-bold text-white">
              Sign In
            </Text>
          )}
        </Pressable>

        <View className="mt-6 flex-row justify-center">

          <Text className="text-slate-500">
            {"Don't have an account? "}
          </Text>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/register",
                params: {
                  returnTo,
                },
              })
            }
            disabled={loading}
          >
            <Text className="font-bold text-purple-800">
              Create account
            </Text>
          </Pressable>

        </View>

        <Text className="mt-8 text-center text-xs leading-5 text-slate-400">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </Text>

      </View>
    </SafeAreaView>
  );
}