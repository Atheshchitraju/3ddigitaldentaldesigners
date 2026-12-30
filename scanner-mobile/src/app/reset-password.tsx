import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { authApi } from "../services/api";
import { AppLogo } from "../components/AppLogo";

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const initialEmail = typeof params.email === "string" ? params.email : "";
  const initialToken = typeof params.token === "string" ? params.token : "";
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const requestReset = async () => {
    if (!email.trim()) {
      Alert.alert("Email required", "Enter the email address for your account.");
      return;
    }

    try {
      setLoading(true);
      const response = await authApi.forgotPassword(email.trim().toLowerCase());
      setEmailSent(true);
      Alert.alert("Check your email", response.message);
    } catch (error) {
      Alert.alert(
        "Unable to send reset email",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const submitNewPassword = async () => {
    if (!token.trim()) {
      Alert.alert("Reset link required", "Open the reset link from your email.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Password too short", "Password must contain at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Passwords do not match", "Enter the same password in both fields.");
      return;
    }

    try {
      setLoading(true);
      const response = await authApi.resetPassword(token.trim(), password);
      Alert.alert("Password reset", response.message, [
        { text: "Sign in", onPress: () => router.replace("/signin") },
      ]);
    } catch (error) {
      Alert.alert(
        "Reset failed",
        error instanceof Error ? error.message : "The reset link may be invalid or expired.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}>
        <Pressable
          className="mt-4 h-10 w-10 items-center justify-center rounded-full bg-slate-100"
          onPress={() => router.back()}
          disabled={loading}
        >
          <Ionicons name="arrow-back" size={21} color="#0F172A" />
        </Pressable>

        <View className="mt-5 flex-row items-center">
          <AppLogo size={36} />
          <Text className="ml-3 text-sm font-bold text-slate-700">
            Digital Dental Designers
          </Text>
        </View>

        <Text className="mt-8 text-3xl font-bold text-slate-900">Reset password</Text>
        <Text className="mt-2 text-base text-slate-500">
          Request a reset email, then use the link from your inbox.
        </Text>

        <Text className="mb-2 mt-8 text-sm font-semibold text-slate-700">Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="email"
          editable={!loading && !emailSent}
          className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
        />

        {!emailSent && (
          <Pressable
            className="mt-6 h-14 items-center justify-center rounded-2xl bg-teal-700"
            onPress={requestReset}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-base font-bold text-white">Send reset email</Text>
            )}
          </Pressable>
        )}

        {emailSent && (
          <>
            <Text className="mb-2 mt-8 text-sm font-semibold text-slate-700">
              Reset token
            </Text>
            <TextInput
              value={token}
              onChangeText={setToken}
              placeholder="Paste the token from the reset link"
              autoCapitalize="none"
              editable={!loading}
              className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
            />

            <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
              New password
            </Text>
            <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-2">
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Enter a new password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPassword}
                textContentType="newPassword"
                autoComplete="new-password"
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

            <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
              Confirm password
            </Text>
            <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-2">
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm the new password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showConfirmPassword}
                textContentType="newPassword"
                autoComplete="new-password"
                editable={!loading}
                className="flex-1 text-base text-slate-900"
              />
              <Pressable
                onPress={() => setShowConfirmPassword((prev) => !prev)}
                disabled={loading}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                className="h-10 w-10 items-center justify-center rounded-xl"
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                  size={21}
                  color="#64748B"
                />
              </Pressable>
            </View>

            <Pressable
              className="mt-8 h-14 items-center justify-center rounded-2xl bg-teal-700"
              onPress={submitNewPassword}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-base font-bold text-white">Reset password</Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}