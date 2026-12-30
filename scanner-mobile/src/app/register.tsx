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
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";

import { authApi } from "../services/api";
import { useAuth } from "../services/AuthContext";
import LabBrand from "../components/LabBrand";

export default function RegisterScreen() {
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{
    returnTo?: string;
  }>();

  const returnTo =
    typeof params.returnTo === "string"
      ? params.returnTo
      : "/(tabs)/home";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [accountType, setAccountType] =
    useState<"Clinic" | "Dental Lab">("Clinic");

  const [organizationName, setOrganizationName] =
    useState("");

  const [city, setCity] = useState("");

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

  const handleRegister = async () => {
    if (!name.trim()) {
      Alert.alert(
        "Name required",
        "Please enter your full name.",
      );
      return;
    }
    if (!email.trim()) {
      Alert.alert(
        "Email required",
        "Please enter your email address.",
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    const cleanPhone =
      phone.replace(/\D/g, "");

    if (cleanPhone.length !== 10) {
      Alert.alert(
        "Invalid phone",
        "Please enter a valid 10-digit Indian mobile number.",
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Password too short",
        "Password must contain at least 6 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(
        "Passwords do not match",
        "Please enter the same password in both fields.",
      );
      return;
    }

    try {
      setLoading(true);

      const response =
        await authApi.register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: cleanPhone,
          password,
          accountType,
          organizationName:
            organizationName.trim(),
          city: city.trim(),
        });

      await signIn(response.token, response.user);

      Alert.alert(
        "Account created",
        "Your account has been created successfully.",
        [
          {
            text: "Continue",
            onPress: () =>
              router.replace(
                getReturnRoute() as any,
              ),
          },
        ],
      );
    } catch (error) {
      console.error(
        "Registration error:",
        error,
      );

      Alert.alert(
        "Registration failed",
        error instanceof Error
          ? error.message
          : "Unable to create your account.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 40,
        }}
      >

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
          <LabBrand
            title="Digital Dental Designers"
            subtitle="Clinics & Dental Labs · India"
          />
        </View>

        <View className="mt-8">

          <Text className="text-3xl font-bold text-slate-900">
            Create account
          </Text>

          <Text className="mt-2 text-base text-slate-500">
            Create your account to book scanners.
          </Text>

        </View>

        {/* Name */}

        <Text className="mb-2 mt-8 text-sm font-semibold text-slate-700">
          Full Name
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
          placeholderTextColor="#94A3B8"
          editable={!loading}
          className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
        />

        {/* Email */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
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

        {/* Phone */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          Mobile Number
        </Text>

        <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 px-4">
          <Text className="mr-3 border-r border-slate-300 pr-3 text-base font-semibold text-slate-700">
            +91
          </Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor="#94A3B8"
            keyboardType="phone-pad"
            maxLength={10}
            editable={!loading}
            className="h-full flex-1 text-base text-slate-900"
          />
        </View>

        {/* Account Type */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          Account Type
        </Text>

        <View className="flex-row">

          <Pressable
            onPress={() =>
              setAccountType("Clinic")
            }
            className={`mr-3 h-14 flex-1 items-center justify-center rounded-2xl border ${
              accountType === "Clinic"
                ? "border-purple-800 bg-purple-50"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <Text
              className={`text-center font-bold ${
                accountType === "Clinic"
                  ? "text-purple-800"
                  : "text-slate-600"
              }`}
            >
              Clinic
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setAccountType("Dental Lab")
            }
            className={`h-14 flex-1 items-center justify-center rounded-2xl border ${
              accountType === "Dental Lab"
                ? "border-purple-800 bg-purple-50"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <Text
              className={`text-center font-bold ${
                accountType === "Dental Lab"
                  ? "text-purple-800"
                  : "text-slate-600"
              }`}
            >
              Dental Lab
            </Text>
          </Pressable>

        </View>

        {/* Organization */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          Organization / Clinic Name
        </Text>

        <TextInput
          value={organizationName}
          onChangeText={setOrganizationName}
          placeholder="Enter organization name"
          placeholderTextColor="#94A3B8"
          editable={!loading}
          className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
        />

        {/* City */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          City
        </Text>

        <TextInput
          value={city}
          onChangeText={setCity}
          placeholder="e.g. Bengaluru"
          placeholderTextColor="#94A3B8"
          editable={!loading}
          className="h-14 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
        />

        {/* Password */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          Password
        </Text>

        <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-2">
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Create a password"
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

        {/* Confirm Password */}

        <Text className="mb-2 mt-5 text-sm font-semibold text-slate-700">
          Confirm Password
        </Text>

        <View className="h-14 flex-row items-center rounded-2xl border border-slate-200 bg-slate-50 pl-4 pr-2">
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm your password"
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

        {/* Create */}

        <Pressable
          className="mt-8 h-14 items-center justify-center rounded-2xl bg-purple-800"
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-base font-bold text-white">
              Create Account
            </Text>
          )}
        </Pressable>

        <View className="mt-6 flex-row justify-center">

          <Text className="text-slate-500">
            Already have an account?{" "}
          </Text>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/signin",
                params: {
                  returnTo,
                },
              })
            }
            disabled={loading}
          >
            <Text className="font-bold text-purple-800">
              Sign In
            </Text>
          </Pressable>

        </View>

        <Text className="mt-8 text-center text-xs leading-5 text-slate-400">
          By creating an account, you agree to our Terms of Service and Privacy
          Policy.
        </Text>

      </ScrollView>
    </SafeAreaView>
  );
}