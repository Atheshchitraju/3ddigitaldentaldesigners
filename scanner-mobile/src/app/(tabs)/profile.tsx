import React, { useCallback, useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";

import { authApi } from "../../services/api";
import { authStorage } from "../../services/authStorage";
import { useAuth } from "../../services/AuthContext";
import { AppLogo } from "../../components/AppLogo";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  gold: "#E5B84B",
  text: "#171717",
  secondary: "#737373",
  border: "#E5E7EB",
  green: "#159A62",
  red: "#D94B63",
};

type AccountType = "Clinic" | "Dental Lab";

type MediaItem = {
  id: string;
  uri: string;
  type: "image" | "video";
};

type NotificationPreferences = {
  bookingUpdates: boolean;
  scannerUpdates: boolean;
  scannerArriving: boolean;
  bookingCompleted: boolean;
  promotions: boolean;
};

const PROFILE_IMAGE_KEY = "@ddd_profile_image";
const MEDIA_KEY = "@ddd_profile_media";
const LANGUAGE_KEY = "@ddd_language";
const NOTIFICATION_KEY = "@ddd_notification_preferences";

const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  bookingUpdates: true,
  scannerUpdates: true,
  scannerArriving: true,
  bookingCompleted: true,
  promotions: false,
};

// --------------------------------------------------
// MENU ITEM (defined outside the screen so it is not re-created each render)
// --------------------------------------------------

function MenuItem({
  icon,
  title,
  subtitle,
  onPress,
  danger = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center px-4 py-4">
      <View
        className={`h-11 w-11 items-center justify-center rounded-xl ${
          danger ? "bg-red-50" : "bg-purple-50"
        }`}
      >
        <Ionicons
          name={icon}
          size={21}
          color={danger ? COLORS.red : COLORS.purple}
        />
      </View>

      <View className="ml-3 flex-1">
        <Text
          className={`text-[14px] font-semibold ${
            danger ? "text-[#D94B63]" : "text-slate-900"
          }`}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text className="mt-1 text-xs text-slate-500">{subtitle}</Text>
        ) : null}
      </View>

      <Ionicons name="chevron-forward" size={18} color="#A3A3A3" />
    </Pressable>
  );
}

// --------------------------------------------------
// NOTIFICATION SETTING ROW
// --------------------------------------------------

function NotificationSetting({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View className="flex-row items-center px-4 py-4">
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-purple-50">
        <Ionicons name={icon} size={21} color={COLORS.purple} />
      </View>

      <View className="ml-3 flex-1 pr-3">
        <Text className="text-[14px] font-semibold text-slate-900">
          {title}
        </Text>

        <Text className="mt-1 text-xs leading-5 text-slate-500">
          {subtitle}
        </Text>
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{
          false: "#D1D5DB",
          true: "#C4B5FD",
        }}
        thumbColor={value ? COLORS.purple : "#F9FAFB"}
      />
    </View>
  );
}

export default function ProfileScreen() {
  const { signOut } = useAuth();
  // --------------------------------------------------
  // STATE
  // --------------------------------------------------

  const [profile, setProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  const [language, setLanguage] = useState("English");
  const [notificationPreferences, setNotificationPreferences] =
    useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] = useState("Checking...");
  const [notificationPermission, setNotificationPermission] =
    useState("Checking...");
  const [passwordResetLoading, setPasswordResetLoading] = useState(false);

  // --------------------------------------------------
  // LOAD LOCAL SETTINGS + PERMISSIONS
  // --------------------------------------------------

  const refreshPermissionStatus = useCallback(async () => {
    try {
      if (Platform.OS === "web") {
        setLocationStatus("Browser permission");
        setNotificationPermission("Browser permission");
        return;
      }

      const location = await Location.getForegroundPermissionsAsync();
      setLocationStatus(
        location.granted
          ? "Allowed"
          : location.canAskAgain
            ? "Not allowed"
            : "Blocked — open Settings",
      );

      setNotificationPermission("In-app preferences");
    } catch (error) {
      console.error("Permission status error:", error);
    }
  }, []);

  const loadLocalProfileSettings = useCallback(async () => {
    try {
      const [savedImage, savedMedia, savedLanguage] = await Promise.all([
        AsyncStorage.getItem(PROFILE_IMAGE_KEY),
        AsyncStorage.getItem(MEDIA_KEY),
        AsyncStorage.getItem(LANGUAGE_KEY),
      ]);

      if (savedImage) setProfileImage(savedImage);
      if (savedMedia) setMedia(JSON.parse(savedMedia));
      if (savedLanguage) setLanguage(savedLanguage);
      await refreshPermissionStatus();
    } catch (error) {
      console.error("Profile settings load error:", error);
    }
  }, [refreshPermissionStatus]);

  // --------------------------------------------------
  // LOAD NOTIFICATION PREFERENCES
  // --------------------------------------------------

  const loadNotificationPreferences = useCallback(async () => {
    try {
      setNotificationError(null);
      const saved = await AsyncStorage.getItem(NOTIFICATION_KEY);
      setNotificationLoading(true);

      if (!saved) {
        return;
      }

      const parsed: Partial<NotificationPreferences> & {
        scannerArrived?: boolean; // old key name, migrated below
      } = JSON.parse(saved);

      const { scannerArrived, ...rest } = parsed;

      setNotificationPreferences({
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...(typeof scannerArrived === "boolean"
          ? { scannerArriving: scannerArrived }
          : {}),
        ...rest,
      });
    } catch (error) {
      console.error("Notification preferences loading error:", error);
      setNotificationError("Saved preferences could not be loaded.");
    } finally {
      setNotificationLoading(false);
    }
  }, []);

  // --------------------------------------------------
  // LOAD PROFILE FROM API
  // --------------------------------------------------

  const loadProfile = useCallback(async () => {
    try {
      const token = await authStorage.getToken();

      if (!token) {
        router.replace("/signin");
        return;
      }

      const response = await authApi.getCurrentUser(token);

      if (response.success && response.user) {
        setProfile(response.user);
      }
    } catch (error) {
      console.error("Profile loading error:", error);
      await authStorage.removeToken();
      router.replace("/auth");
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadProfile());
    void Promise.resolve().then(() => loadLocalProfileSettings());
    void Promise.resolve().then(() => loadNotificationPreferences());
  }, [
    loadLocalProfileSettings,
    loadNotificationPreferences,
    loadProfile,
  ]);

  // --------------------------------------------------
  // DERIVED DISPLAY VALUES
  // --------------------------------------------------

  const accountType: AccountType =
    profile?.accountType === "Dental Lab" ? "Dental Lab" : "Clinic";

  const displayName = profileLoading ? "Loading..." : profile?.name || "User";
  const displayInitial = (profile?.name || "U").charAt(0).toUpperCase();
  const displayPhone = profile?.phone || "Phone not available";
  const displayEmail = profile?.email || "Email not available";
  const displayOrganization =
    profile?.organizationName || "Organization not added";
  const displayCity = profile?.city || "City not added";

  const allNotificationsOff =
    Object.values(notificationPreferences).filter(Boolean).length === 0;

  // --------------------------------------------------
  // PROFILE IMAGE
  // --------------------------------------------------

  async function changeProfilePhoto() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission required",
          "Please allow photo library access to select a profile photo.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setProfileImage(uri);
        await AsyncStorage.setItem(PROFILE_IMAGE_KEY, uri);
      }
    } catch (error) {
      console.error("Profile photo error:", error);
      Alert.alert("Unable to select photo", "Please try again.");
    }
  }

  async function removeProfilePhoto() {
    try {
      await AsyncStorage.removeItem(PROFILE_IMAGE_KEY);
      setProfileImage(null);
    } catch (error) {
      console.error("Remove profile photo error:", error);
      Alert.alert("Unable to remove photo", "Please try again.");
    }
  }

  function handleProfilePhotoPress() {
    if (!profileImage) {
      changeProfilePhoto();
      return;
    }
    Alert.alert("Profile Photo", "What would you like to do?", [
      { text: "Change Photo", onPress: changeProfilePhoto },
      {
        text: "Remove Photo",
        style: "destructive",
        onPress: removeProfilePhoto,
      },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  // --------------------------------------------------
  // MEDIA UPLOAD
  // --------------------------------------------------

  async function uploadMedia() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission required",
          "Please allow photo and video access to upload media.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 0.85,
      });

      if (result.canceled || !result.assets.length) {
        return;
      }

      const newMedia: MediaItem[] = result.assets.map((asset, index) => ({
        id: `${Date.now()}-${index}`,
        uri: asset.uri,
        type: asset.type === "video" ? "video" : "image",
      }));

      setMedia((previous) => {
        const updated = [...previous, ...newMedia];
        AsyncStorage.setItem(MEDIA_KEY, JSON.stringify(updated)).catch(
          () => {},
        );
        return updated;
      });
    } catch (error) {
      console.error("Media upload error:", error);
      Alert.alert("Unable to select media", "Please try again.");
    }
  }

  // --------------------------------------------------
  // REMOVE MEDIA
  // --------------------------------------------------

  function removeMedia(id: string) {
    Alert.alert("Remove media", "Do you want to remove this file?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          setMedia((previous) => {
            const updated = previous.filter((item) => item.id !== id);
            AsyncStorage.setItem(MEDIA_KEY, JSON.stringify(updated)).catch(
              () => {},
            );
            return updated;
          });
        },
      },
    ]);
  }

  // --------------------------------------------------
  // SETTINGS
  // --------------------------------------------------

  const updateNotificationPreference = async (
    key: keyof NotificationPreferences,
    value: boolean,
  ) => {
    const previousPreferences = notificationPreferences;
    try {
      const updatedPreferences = {
        ...notificationPreferences,
        [key]: value,
      };

      setNotificationPreferences(updatedPreferences);
      setNotificationError(null);
      setNotificationLoading(true);

      await AsyncStorage.setItem(
        NOTIFICATION_KEY,
        JSON.stringify(updatedPreferences),
      );
    } catch (error) {
      console.error("Notification preference update error:", error);
      setNotificationPreferences(previousPreferences);
      setNotificationError("This setting could not be saved. Please try again.");
    } finally {
      setNotificationLoading(false);
    }
  };

  async function selectLanguage(nextLanguage: string) {
    setLanguage(nextLanguage);
    await AsyncStorage.setItem(LANGUAGE_KEY, nextLanguage);
    setShowLanguageModal(false);
    Alert.alert(
      "Language updated",
      `${nextLanguage} is now selected. The preference is saved on this device.`,
    );
  }

  async function requestLocationPermission() {
    try {
      if (Platform.OS === "web") {
        Alert.alert(
          "Location",
          "Location permission is managed by your browser.",
        );
        return;
      }
      const result = await Location.requestForegroundPermissionsAsync();
      await refreshPermissionStatus();
      if (!result.granted && !result.canAskAgain) {
        Alert.alert(
          "Location permission blocked",
          "Please open your device Settings and allow location access for this app.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ],
        );
      }
    } catch (error) {
      console.error("Location permission error:", error);
      Alert.alert("Location", "Unable to check location permission.");
    }
  }

  // Expo Go: real push permission is not available, so this only explains.
  // Once on a development build, call Notifications.requestPermissionsAsync() here.
  async function requestNotificationPermission() {
    if (Platform.OS === "web") {
      Alert.alert(
        "Notifications",
        "Notification permission is managed by your browser.",
      );
      return;
    }
    Alert.alert(
      "Notifications",
      "Push notifications will be enabled in the Android development build. Your preferences below are saved on this device.",
      [
        { text: "OK", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
  }

  async function openAppSettings() {
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert("Settings", "Unable to open device settings.");
    }
  }

  async function sendPasswordResetLink() {
    if (!displayEmail || displayEmail === "Email not available") {
      Alert.alert(
        "Email required",
        "No account email is available for this profile.",
      );
      return;
    }
    try {
      setPasswordResetLoading(true);
      const response = await authApi.forgotPassword(displayEmail);
      if (!response.success) {
        throw new Error(response.message || "Unable to send password reset email");
      }
      setShowPasswordModal(false);
      Alert.alert(
        "Reset link sent",
        `A password reset link has been sent to ${displayEmail}. Open the email and choose a new password.`,
      );
    } catch (error: any) {
      console.error("Password reset request error:", error);
      Alert.alert(
        "Unable to reset password",
        error?.message || "Please try again later.",
      );
    } finally {
      setPasswordResetLoading(false);
    }
  }

  // --------------------------------------------------
  // ACCOUNT TYPE
  // --------------------------------------------------

  function selectAccountType(type: AccountType) {
    setProfile((previous: any) => ({
      ...(previous || {}),
      accountType: type,
    }));
    setShowAccountModal(false);
  }

  // --------------------------------------------------
  // SIGN OUT
  // --------------------------------------------------

  const handleSignOut = async () => {
    try {
      setShowSignOutModal(false);
      setProfile(null);
      await signOut();
      router.replace("/auth");
    } catch (error) {
      console.error("Sign out error:", error);
      Alert.alert("Error", "Unable to sign out. Please try again.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* HEADER */}

      <View className="flex-row items-center justify-between px-5 pb-3 pt-2">
        <View>
          <Text className="text-[25px] font-extrabold tracking-tight text-slate-900">
            My Profile
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            Manage your account and preferences
          </Text>
        </View>

        <View className="h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
          <Ionicons name="settings-outline" size={21} color={COLORS.purple} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 120,
        }}
      >
        {/* PROFILE CARD */}

        <View className="mt-3 overflow-hidden rounded-[28px] bg-white shadow-sm">
          <View className="h-24 bg-[#1B0636]" />

          <View className="-mt-12 items-center px-5 pb-5">
            <Pressable onPress={handleProfilePhotoPress} className="relative">
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  className="h-24 w-24 rounded-full border-4 border-white"
                />
              ) : (
                <View className="h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#E5B84B]">
                  <Text className="text-3xl font-extrabold text-[#1B0636]">
                    {displayInitial}
                  </Text>
                </View>
              )}

              <View className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#230A43]">
                <Ionicons name="camera" size={15} color="#FFFFFF" />
              </View>
            </Pressable>

            <Text className="mt-3 text-xl font-extrabold text-slate-900">
              {displayName}
            </Text>
            <Text className="mt-1 text-sm text-slate-500">{displayPhone}</Text>
            <Text className="mt-1 text-xs text-slate-400">{displayEmail}</Text>

            <View className="mt-3 flex-row items-center rounded-full bg-[#FFF7E2] px-4 py-2">
              <Ionicons
                name={accountType === "Clinic" ? "medical-outline" : "flask-outline"}
                size={16}
                color="#9A7314"
              />
              <Text className="ml-2 text-xs font-bold text-[#795B0A]">
                {accountType} Account
              </Text>
            </View>
          </View>
        </View>

        {/* ORGANIZATION */}

        <Text className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
          Organization
        </Text>

        <View className="overflow-hidden rounded-2xl bg-white">
          <MenuItem
            icon="business-outline"
            title={accountType === "Clinic" ? "Clinic Details" : "Lab Details"}
            subtitle={`${displayOrganization} • ${displayCity}`}
            onPress={() =>
              Alert.alert(
                `${accountType} Details`,
                `${displayOrganization}\n${displayCity}`,
              )
            }
          />

          <View className="ml-[68px] border-t border-slate-100" />

          <MenuItem
            icon="person-outline"
            title="Personal Details"
            subtitle="Name, phone and email"
            onPress={() =>
              Alert.alert(
                "Personal Details",
                `Name: ${profile?.name || "User"}\nPhone: ${displayPhone}\nEmail: ${displayEmail}`,
              )
            }
          />

          <View className="ml-[68px] border-t border-slate-100" />

          <MenuItem
            icon="swap-horizontal-outline"
            title="Account Type"
            subtitle={`Currently ${accountType}`}
            onPress={() => setShowAccountModal(true)}
          />
        </View>

        {/* MEDIA */}

        <View className="mt-6 flex-row items-center justify-between px-1">
          <View>
            <Text className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Media
            </Text>
            <Text className="mt-1 text-xs text-slate-500">Photos and videos</Text>
          </View>

          <Pressable
            onPress={uploadMedia}
            className="flex-row items-center rounded-xl bg-[#230A43] px-3 py-2"
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text className="ml-1 text-xs font-bold text-white">Upload</Text>
          </Pressable>
        </View>

        {media.length === 0 ? (
          <Pressable
            onPress={uploadMedia}
            className="mt-2 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8"
          >
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-purple-50">
              <Ionicons name="images-outline" size={27} color={COLORS.purple} />
            </View>

            <Text className="mt-3 text-sm font-bold text-slate-800">
              Add photos & videos
            </Text>

            <Text className="mt-1 text-center text-xs leading-5 text-slate-500">
              Upload clinic or lab photos and videos to your profile
            </Text>

            <Text className="mt-3 text-xs font-semibold text-[#230A43]">
              Choose Media
            </Text>
          </Pressable>
        ) : (
          <View className="mt-3 flex-row flex-wrap">
            {media.map((item) => (
              <View key={item.id} className="mb-2 mr-2">
                <Image
                  source={{ uri: item.uri }}
                  className="h-[105px] w-[105px] rounded-2xl bg-slate-200"
                />

                {item.type === "video" ? (
                  <View className="absolute inset-0 items-center justify-center">
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-black/60">
                      <Ionicons name="play" size={19} color="#FFFFFF" />
                    </View>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => removeMedia(item.id)}
                  className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full bg-black/65"
                >
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}

            <Pressable
              onPress={uploadMedia}
              className="h-[105px] w-[105px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white"
            >
              <Ionicons name="add" size={26} color={COLORS.purple} />
              <Text className="mt-1 text-xs font-semibold text-[#230A43]">
                Add More
              </Text>
            </Pressable>
          </View>
        )}

        {/* SETTINGS */}

        <Text className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
          Settings
        </Text>

        <View className="overflow-hidden rounded-2xl bg-white">
          <MenuItem
            icon="notifications-outline"
            title="Notifications"
            subtitle={
              allNotificationsOff
                ? "All notifications are off"
                : "Booking and scanner preferences"
            }
            onPress={() => {
              refreshPermissionStatus();
              setShowNotificationsModal(true);
            }}
          />

          <View className="ml-[68px] border-t border-slate-100" />

          <MenuItem
            icon="location-outline"
            title="Location & Permissions"
            subtitle={locationStatus}
            onPress={() => {
              refreshPermissionStatus();
              setShowLocationModal(true);
            }}
          />

          <View className="ml-[68px] border-t border-slate-100" />

          <MenuItem
            icon="language-outline"
            title="Language"
            subtitle={language}
            onPress={() => setShowLanguageModal(true)}
          />
        </View>

        {/* SECURITY */}

        <Text className="mb-2 mt-6 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
          Security
        </Text>

        <View className="overflow-hidden rounded-2xl bg-white">
          <MenuItem
            icon="lock-closed-outline"
            title="Change Password"
            subtitle="Send a secure password reset link"
            onPress={() => setShowPasswordModal(true)}
          />

          <View className="ml-[68px] border-t border-slate-100" />

          <MenuItem
            icon="log-out-outline"
            title="Sign Out"
            subtitle="Sign out from this device"
            danger
            onPress={() => setShowSignOutModal(true)}
          />
        </View>

        {/* FOOTER */}

        <View className="items-center pb-5 pt-8">
          <AppLogo size={156} />

          <Text className="mt-2 text-[10px] text-slate-400">
            Digital dentistry. Connected workflow.
          </Text>
        </View>
      </ScrollView>

      {/* ================================================== */}
      {/* ACCOUNT TYPE MODAL */}
      {/* ================================================== */}

      <Modal
        visible={showAccountModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAccountModal(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[30px] bg-white px-5 pb-8 pt-5">
            <View className="mb-5 flex-row items-center justify-between">
              <View>
                <Text className="text-xl font-extrabold text-slate-900">
                  Account Type
                </Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Choose your professional account type
                </Text>
              </View>

              <Pressable
                onPress={() => setShowAccountModal(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={20} color="#171717" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => selectAccountType("Clinic")}
              className={`mb-3 flex-row items-center rounded-2xl border p-4 ${
                accountType === "Clinic"
                  ? "border-[#230A43] bg-purple-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-purple-100">
                <Ionicons name="medical-outline" size={24} color={COLORS.purple} />
              </View>

              <View className="ml-3 flex-1">
                <Text className="text-sm font-bold text-slate-900">Dental Clinic</Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Book scanners for your clinic
                </Text>
              </View>

              {accountType === "Clinic" ? (
                <Ionicons name="checkmark-circle" size={22} color={COLORS.purple} />
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => selectAccountType("Dental Lab")}
              className={`flex-row items-center rounded-2xl border p-4 ${
                accountType === "Dental Lab"
                  ? "border-[#230A43] bg-purple-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
                <Ionicons name="flask-outline" size={24} color="#9A7314" />
              </View>

              <View className="ml-3 flex-1">
                <Text className="text-sm font-bold text-slate-900">Dental Lab</Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Manage your dental lab account
                </Text>
              </View>

              {accountType === "Dental Lab" ? (
                <Ionicons name="checkmark-circle" size={22} color={COLORS.purple} />
              ) : null}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ================================================== */}
      {/* NOTIFICATIONS MODAL */}
      {/* ================================================== */}

      <Modal
        visible={showNotificationsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNotificationsModal(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[85%] rounded-t-[30px] bg-white px-5 pb-8 pt-5">
            {/* HEADER */}

            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-1 pr-4">
                <Text className="text-xl font-extrabold text-slate-900">
                  Notifications
                </Text>

                <Text className="mt-1 text-xs leading-5 text-slate-500">
                  Choose which updates you want to receive.
                </Text>
              </View>

              <Pressable
                onPress={() => setShowNotificationsModal(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={20} color="#171717" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* DEVICE PERMISSION */}

              <View className="mb-4 rounded-2xl bg-purple-50 p-4">
                <View className="flex-row items-center">
                  <Ionicons
                    name="notifications-outline"
                    size={21}
                    color={COLORS.purple}
                  />
                  <View className="ml-3 flex-1">
                    <Text className="text-sm font-bold text-slate-900">
                      Device notification permission
                    </Text>
                    <Text className="mt-1 text-xs text-slate-500">
                      {notificationPermission}
                    </Text>
                  </View>
                  <Pressable
                    onPress={requestNotificationPermission}
                    className="rounded-xl bg-[#230A43] px-3 py-2"
                  >
                    <Text className="text-xs font-bold text-white">Allow</Text>
                  </Pressable>
                </View>
              </View>

              {(notificationLoading || notificationError) && (
                <View className="mb-4 flex-row items-center rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  {notificationLoading ? (
                    <>
                      <ActivityIndicator size="small" color={COLORS.purple} />
                      <Text className="ml-3 text-xs font-semibold text-slate-600">
                        Saving notification preferences...
                      </Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
                      <Text className="ml-2 flex-1 text-xs font-semibold text-[#B4233D]">
                        {notificationError}
                      </Text>
                    </>
                  )}
                </View>
              )}

              {/* SETTINGS */}

              <View className="overflow-hidden rounded-2xl bg-slate-50">
                <NotificationSetting
                  icon="calendar-outline"
                  title="Booking Updates"
                  subtitle="Get updates about your scanner bookings."
                  value={notificationPreferences.bookingUpdates}
                  onValueChange={(value) =>
                    updateNotificationPreference("bookingUpdates", value)
                  }
                />

                <View className="ml-[68px] border-t border-slate-200" />

                <NotificationSetting
                  icon="scan-outline"
                  title="Scanner Updates"
                  subtitle="Get notified when a scanner is assigned or dispatched."
                  value={notificationPreferences.scannerUpdates}
                  onValueChange={(value) =>
                    updateNotificationPreference("scannerUpdates", value)
                  }
                />

                <View className="ml-[68px] border-t border-slate-200" />

                <NotificationSetting
                  icon="navigate-outline"
                  title="Scanner Arriving"
                  subtitle="Know when your scanner is nearby."
                  value={notificationPreferences.scannerArriving}
                  onValueChange={(value) =>
                    updateNotificationPreference("scannerArriving", value)
                  }
                />

                <View className="ml-[68px] border-t border-slate-200" />

                <NotificationSetting
                  icon="checkmark-circle-outline"
                  title="Booking Completed"
                  subtitle="Get notified when your scanner visit is completed."
                  value={notificationPreferences.bookingCompleted}
                  onValueChange={(value) =>
                    updateNotificationPreference("bookingCompleted", value)
                  }
                />

                <View className="ml-[68px] border-t border-slate-200" />

                <NotificationSetting
                  icon="megaphone-outline"
                  title="Promotional Notifications"
                  subtitle="Receive offers, announcements and new feature updates."
                  value={notificationPreferences.promotions}
                  onValueChange={(value) =>
                    updateNotificationPreference("promotions", value)
                  }
                />
              </View>

              {/* INFORMATION */}

              <View className="mt-4 rounded-2xl bg-purple-50 px-4 py-3">
                <View className="flex-row items-start">
                  <Ionicons
                    name="information-circle-outline"
                    size={19}
                    color={COLORS.purple}
                  />

                  <Text className="ml-2 flex-1 text-xs leading-5 text-purple-900">
                    These settings control your notification preferences.
                    Actual push notifications will be connected later.
                  </Text>
                </View>
              </View>
            </ScrollView>

            {/* DONE */}

            <Pressable
              onPress={() => setShowNotificationsModal(false)}
              className="mt-5 h-12 items-center justify-center rounded-2xl bg-[#230A43]"
            >
              <Text className="font-bold text-white">Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ================================================== */}
      {/* LOCATION MODAL */}
      {/* ================================================== */}

      <Modal
        visible={showLocationModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLocationModal(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[30px] bg-white px-5 pb-8 pt-5">
            <View className="mb-5 flex-row items-center justify-between">
              <View>
                <Text className="text-xl font-extrabold text-slate-900">
                  Location & Permissions
                </Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Permissions used for scanner discovery
                </Text>
              </View>
              <Pressable
                onPress={() => setShowLocationModal(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={20} color="#171717" />
              </Pressable>
            </View>

            <View className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <View className="flex-row items-center">
                <View className="h-11 w-11 items-center justify-center rounded-xl bg-purple-100">
                  <Ionicons name="location" size={21} color={COLORS.purple} />
                </View>
                <View className="ml-3 flex-1">
                  <Text className="text-sm font-bold text-slate-900">Location access</Text>
                  <Text className="mt-1 text-xs text-slate-500">{locationStatus}</Text>
                </View>
              </View>
            </View>

            <Pressable
              onPress={requestLocationPermission}
              className="mt-4 h-12 items-center justify-center rounded-2xl bg-[#230A43]"
            >
              <Text className="font-bold text-white">Allow Location</Text>
            </Pressable>

            <Pressable
              onPress={openAppSettings}
              className="mt-3 h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white"
            >
              <Text className="font-bold text-slate-800">Open Device Settings</Text>
            </Pressable>

            <Pressable
              onPress={() => setShowLocationModal(false)}
              className="mt-3 h-12 items-center justify-center"
            >
              <Text className="font-semibold text-slate-500">Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ================================================== */}
      {/* LANGUAGE MODAL */}
      {/* ================================================== */}

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[30px] bg-white px-5 pb-8 pt-5">
            <View className="mb-5 flex-row items-center justify-between">
              <View>
                <Text className="text-xl font-extrabold text-slate-900">Language</Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Choose your preferred language
                </Text>
              </View>
              <Pressable
                onPress={() => setShowLanguageModal(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={20} color="#171717" />
              </Pressable>
            </View>

            {["English", "Kannada", "Telugu", "Hindi"].map((item) => (
              <Pressable
                key={item}
                onPress={() => selectLanguage(item)}
                className={`mb-3 flex-row items-center rounded-2xl border p-4 ${
                  language === item
                    ? "border-[#230A43] bg-purple-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
                  <Ionicons name="language-outline" size={20} color={COLORS.purple} />
                </View>
                <Text className="ml-3 flex-1 text-sm font-bold text-slate-900">
                  {item}
                </Text>
                {language === item ? (
                  <Ionicons name="checkmark-circle" size={22} color={COLORS.purple} />
                ) : null}
              </Pressable>
            ))}

            <Text className="mt-1 text-center text-[11px] leading-5 text-slate-400">
              The selected language is saved on this device. App-wide translation
              can be wired to the same preference later.
            </Text>
          </View>
        </View>
      </Modal>

      {/* ================================================== */}
      {/* CHANGE PASSWORD MODAL */}
      {/* ================================================== */}

      <Modal
        visible={showPasswordModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1 justify-end bg-black/40"
        >
          <View className="rounded-t-[30px] bg-white px-5 pb-8 pt-5">
            <View className="mb-5 flex-row items-center justify-between">
              <View>
                <Text className="text-xl font-extrabold text-slate-900">
                  Change Password
                </Text>
                <Text className="mt-1 text-xs text-slate-500">
                  Use the secure password reset email
                </Text>
              </View>
              <Pressable
                onPress={() => setShowPasswordModal(false)}
                className="h-10 w-10 items-center justify-center rounded-full bg-slate-100"
              >
                <Ionicons name="close" size={20} color="#171717" />
              </Pressable>
            </View>

            <View className="rounded-2xl bg-slate-50 p-4">
              <Text className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Reset email
              </Text>
              <TextInput
                value={displayEmail}
                editable={false}
                className="mt-2 h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700"
              />
              <Text className="mt-2 text-xs leading-5 text-slate-500">
                We will send a secure password reset link to this account email.
                No password is stored in the app.
              </Text>
            </View>

            <Pressable
              onPress={sendPasswordResetLink}
              disabled={passwordResetLoading}
              className={`mt-5 h-12 items-center justify-center rounded-2xl ${
                passwordResetLoading ? "bg-purple-300" : "bg-[#230A43]"
              }`}
            >
              <Text className="font-bold text-white">
                {passwordResetLoading ? "Sending..." : "Send Reset Link"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setShowPasswordModal(false)}
              className="mt-3 h-12 items-center justify-center"
            >
              <Text className="font-semibold text-slate-500">Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ================================================== */}
      {/* SIGN OUT CONFIRMATION */}
      {/* ================================================== */}

      <Modal
        visible={showSignOutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSignOutModal(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 px-5">
          <View className="w-full rounded-3xl bg-white p-5">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-red-50">
              <Ionicons name="log-out-outline" size={23} color={COLORS.red} />
            </View>

            <Text className="mt-4 text-xl font-extrabold text-slate-900">
              Sign out?
            </Text>
            <Text className="mt-2 text-sm leading-6 text-slate-500">
              You will be returned to the login screen. Your account data remains
              on the server.
            </Text>

            <Pressable
              onPress={handleSignOut}
              className="mt-5 h-12 items-center justify-center rounded-2xl bg-[#D94B63]"
            >
              <Text className="font-bold text-white">Sign Out</Text>
            </Pressable>
            <Pressable
              onPress={() => setShowSignOutModal(false)}
              className="mt-3 h-12 items-center justify-center"
            >
              <Text className="font-semibold text-slate-500">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}