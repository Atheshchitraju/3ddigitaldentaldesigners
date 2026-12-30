import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StatusBar,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import LocationPicker from "../components/location-picker/LocationPicker";
import { BrandLogo } from "../components/LabBrand";
import { authApi } from "../services/api";
import { authStorage } from "../services/authStorage";

export default function LocationPickerRoute() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        const token = await authStorage.getToken();

        if (!token) {
          if (mounted) {
            router.replace({
              pathname: "/auth",
              params: {
                returnTo: "/location-picker",
              },
            });
          }
          return;
        }

        await authApi.getCurrentUser(token);

        if (mounted) {
          setAuthenticated(true);
        }
      } catch (error) {
        console.log("Booking auth check failed:", error);

        await authStorage.removeToken();

        if (mounted) {
          router.replace({
            pathname: "/auth",
            params: {
              returnTo: "/location-picker",
            },
          });
        }
      } finally {
        if (mounted) {
          setCheckingAuth(false);
        }
      }
    };

    checkAuth();

    return () => {
      mounted = false;
    };
  }, []);

  if (checkingAuth) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center bg-[#F7F7F9] px-6"
        edges={["top", "bottom"]}
      >
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

        <BrandLogo width={72} />

        <ActivityIndicator
          size="small"
          color="#230A43"
          className="mt-4"
        />

        <Text className="mt-2.5 text-sm font-bold text-slate-900">
          Checking your account...
        </Text>
        <Text className="mt-1 text-center text-xs text-slate-500">
          Verifying session before opening clinic map
        </Text>
      </SafeAreaView>
    );
  }

  if (!authenticated) {
    return null;
  }

  return <LocationPicker />;
}