import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { Region } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";

import LeafletMap from "./LeafletMap.native";
import { scannerApi, Scanner } from "../../services/api";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  purpleSoft: "#F6F0FA",
  purpleBorder: "#E8DDF0",
  gold: "#E5B84B",
  goldSoft: "#FFFBEB",
  goldText: "#795B0A",
  goldIcon: "#9A7314",
  text: "#171717",
  textSecondary: "#737373",
  muted: "#A3A3A3",
  border: "#E5E7EB",
  subtleBorder: "#F1F5F9",
  green: "#159A62",
  greenSoft: "#ECFDF5",
  red: "#D94B63",
  redSoft: "#FEF2F2",
};

const DEFAULT_REGION: Region = {
  latitude: 12.9352,
  longitude: 77.6245,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

// Scanner service radius.
// Change this later if your actual service area is different.
const SERVICE_RADIUS_KM = 50;

function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const earthRadius = 6371;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
}

function parseGoogleMapsLink(value: string) {
  try {
    const decoded = decodeURIComponent(value);

    // Example:
    // https://www.google.com/maps/@12.9352,77.6245,17z
    const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);

    if (atMatch) {
      return {
        latitude: Number(atMatch[1]),
        longitude: Number(atMatch[2]),
      };
    }

    // Example:
    // ?q=12.9352,77.6245
    const queryMatch = decoded.match(
      /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    );

    if (queryMatch) {
      return {
        latitude: Number(queryMatch[1]),
        longitude: Number(queryMatch[2]),
      };
    }

    // Raw coordinates:
    // 12.9352,77.6245
    const coordinateMatch = decoded.match(
      /(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    );

    if (coordinateMatch) {
      const latitude = Number(coordinateMatch[1]);
      const longitude = Number(coordinateMatch[2]);

      if (
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
      ) {
        return {
          latitude,
          longitude,
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

export default function LocationPicker() {
  const [selectedLocation, setSelectedLocation] = useState({
    latitude: DEFAULT_REGION.latitude,
    longitude: DEFAULT_REGION.longitude,
  });

  const [address, setAddress] = useState("Select your clinic location");
  const [city, setCity] = useState("");
  const [searchText, setSearchText] = useState("");
  const [mapsLink, setMapsLink] = useState("");
  const [scanners, setScanners] = useState<Scanner[]>([]);
  const [nearestScanner, setNearestScanner] = useState<Scanner | null>(null);
  const [nearestDistance, setNearestDistance] = useState<number | null>(null);
  const [loadingScanners, setLoadingScanners] = useState(true);
  const [searching, setSearching] = useState(false);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState("");

  const isServiceable = useMemo(() => {
    if (!nearestScanner || nearestDistance === null) {
      return false;
    }

    return nearestDistance <= SERVICE_RADIUS_KM;
  }, [nearestScanner, nearestDistance]);

  // --------------------------------------------------
  // CURRENT LOCATION
  // --------------------------------------------------

  const updateAddress = useCallback(
    async (latitude: number, longitude: number) => {
      try {
        const results = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });

        if (!results.length) {
          setAddress(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
          return;
        }

        const result = results[0];
        const parts = [
          result.name,
          result.street,
          result.district,
          result.subregion,
        ].filter(Boolean);

        setAddress(
          parts.join(", ") || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
        );
        setCity(result.city || result.subregion || result.district || "");
      } catch (error) {
        console.error("Reverse geocoding error:", error);
        setAddress(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        setCity("");
      }
    },
    [],
  );

  const initializeLocation = useCallback(async () => {
    try {
      setLocationLoading(true);
      setLocationError("");

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        setLocationError(
          "Location permission is required to select your clinic location.",
        );

        setLocationLoading(false);
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const latitude = current.coords.latitude;
      const longitude = current.coords.longitude;

      setSelectedLocation({
        latitude,
        longitude,
      });

      await updateAddress(latitude, longitude);
    } catch (error) {
      console.error("Location error:", error);

      setLocationError("Unable to get your current location.");
    } finally {
      setLocationLoading(false);
    }
  }, [updateAddress]);

  // --------------------------------------------------
  // LOAD SCANNERS
  // --------------------------------------------------

  const loadScanners = useCallback(async () => {
    try {
      setLoadingScanners(true);

      const data = await scannerApi.getScanners();

      const validScanners = Array.isArray(data)
        ? data.filter(
            (scanner) =>
              typeof scanner.latitude === "number" &&
              typeof scanner.longitude === "number" &&
              scanner.latitude !== 0 &&
              scanner.longitude !== 0,
          )
        : [];

      setScanners(validScanners);
    } catch (error) {
      console.error("Scanner loading error:", error);
    } finally {
      setLoadingScanners(false);
    }
  }, []);

  // --------------------------------------------------
  // FIND NEAREST SCANNER
  // --------------------------------------------------

  const calculateNearestScanner = useCallback(
    (latitude: number, longitude: number) => {
      if (!scanners.length) {
        setNearestScanner(null);
        setNearestDistance(null);
        return;
      }

      let closest: Scanner | null = null;
      let closestDistance = Infinity;

      for (const scanner of scanners) {
        if (
          scanner.latitude === undefined ||
          scanner.longitude === undefined ||
          scanner.latitude === 0 ||
          scanner.longitude === 0
        ) {
          continue;
        }

        const distance = calculateDistance(
          latitude,
          longitude,
          scanner.latitude,
          scanner.longitude,
        );

        if (distance < closestDistance) {
          closestDistance = distance;
          closest = scanner;
        }
      }

      setNearestScanner(closest);
      setNearestDistance(closest ? closestDistance : null);
    },
    [scanners],
  );

  useEffect(() => {
    void Promise.resolve().then(() => initializeLocation());
    void Promise.resolve().then(() => loadScanners());
  }, [initializeLocation, loadScanners]);

  useEffect(() => {
    void Promise.resolve().then(() =>
      calculateNearestScanner(
        selectedLocation.latitude,
        selectedLocation.longitude,
      ),
    );
  }, [calculateNearestScanner, selectedLocation]);

  // --------------------------------------------------
  // SELECT LOCATION
  // --------------------------------------------------

  async function selectLocation(latitude: number, longitude: number) {
    setSelectedLocation({
      latitude,
      longitude,
    });

    await updateAddress(latitude, longitude);
  }

  // --------------------------------------------------
  // SEARCH LOCATION
  // --------------------------------------------------

  async function searchLocation() {
    if (!searchText.trim()) {
      return;
    }

    Keyboard.dismiss();

    setSearching(true);
    setLocationError("");

    try {
      const results = await Location.geocodeAsync(searchText.trim());

      if (!results.length) {
        setLocationError(
          "Location not found. Try entering a complete address or area name.",
        );

        return;
      }

      const result = results[0];

      await selectLocation(result.latitude, result.longitude);

      setSearchText("");
    } catch (error) {
      console.error("Search error:", error);

      setLocationError("Unable to search this location.");
    } finally {
      setSearching(false);
    }
  }

  // --------------------------------------------------
  // GOOGLE MAPS LINK
  // --------------------------------------------------

  async function useMapsLink() {
    Keyboard.dismiss();

    if (!mapsLink.trim()) {
      return;
    }

    setSearching(true);
    setLocationError("");

    try {
      const coordinates = parseGoogleMapsLink(mapsLink.trim());

      if (!coordinates) {
        setLocationError(
          "Could not find coordinates in this Google Maps link.",
        );

        return;
      }

      await selectLocation(coordinates.latitude, coordinates.longitude);

      setMapsLink("");
    } catch (error) {
      console.error("Maps link error:", error);

      setLocationError("Unable to use this Maps link.");
    } finally {
      setSearching(false);
    }
  }

  // --------------------------------------------------
  // CONTINUE TO BOOKING
  // --------------------------------------------------

  function continueBooking() {
    if (!isServiceable) {
      return;
    }

    router.push({
      pathname: "/booking/clinic-details",
      params: {
        bookingMode: "true",
        latitude: String(selectedLocation.latitude),
        longitude: String(selectedLocation.longitude),
        clinicAddress: address,
        city,
        scannerId: nearestScanner?.deviceId || "",
        scannerDistance: String(nearestDistance || 0),
      },
    });
  }

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (locationLoading) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center bg-[#F7F7F9] px-6"
        edges={["top", "bottom"]}
      >
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

        <View className="h-14 w-14 items-center justify-center rounded-2xl border border-[#E5B84B] bg-[#1B0636] shadow-sm">
          <Text className="text-lg font-extrabold italic text-[#E5B84B]">
            3D
          </Text>
        </View>

        <ActivityIndicator
          size="small"
          color={COLORS.purple}
          className="mt-4"
        />

        <Text className="mt-2 text-sm font-semibold text-slate-900">
          Finding clinic location...
        </Text>
        <Text className="mt-1 text-center text-xs text-slate-500">
          Checking GPS and nearby scanner availability
        </Text>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------
  // SCREEN
  // --------------------------------------------------

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* HEADER */}

      <View className="flex-row items-center border-b border-slate-200 bg-[#F7F7F9] px-4 py-3">
        <Pressable
          onPress={() => router.back()}
          className="h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.text} />
        </Pressable>

        <View className="ml-3 flex-1">
          <Text className="text-[17px] font-extrabold tracking-tight text-slate-900">
            Confirm clinic pin location
          </Text>
          <Text className="text-xs text-slate-500">
            Move pin or search to match nearest scanner
          </Text>
        </View>

        <Pressable
          onPress={initializeLocation}
          className="h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <Ionicons name="locate-outline" size={20} color={COLORS.purple} />
        </Pressable>
      </View>

      {/* SEARCH PANEL */}

      <View className="absolute left-0 right-0 top-[76px] z-20 px-4">
        <View className="rounded-2xl border border-slate-200 bg-white p-3 shadow-md">
          {/* LOCATION SEARCH */}

          <View className="h-11 flex-row items-center rounded-xl border border-slate-200 bg-[#F7F7F9] px-3">
            <View className="h-7 w-7 items-center justify-center rounded-lg bg-[#F6F0FA]">
              <Ionicons name="search-outline" size={16} color={COLORS.purple} />
            </View>

            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={searchLocation}
              placeholder="Search clinic or lab address"
              placeholderTextColor={COLORS.muted}
              className="ml-2.5 flex-1 text-sm font-medium text-slate-900"
              returnKeyType="search"
            />

            {searching ? (
              <ActivityIndicator size="small" color={COLORS.purple} />
            ) : null}
          </View>

          {/* GOOGLE MAPS LINK */}

          <View className="mt-2 h-11 flex-row items-center rounded-xl border border-slate-200 bg-[#F7F7F9] px-3">
            <View className="h-7 w-7 items-center justify-center rounded-lg bg-[#FFFBEB]">
              <Ionicons
                name="link-outline"
                size={16}
                color={COLORS.goldIcon}
              />
            </View>

            <TextInput
              value={mapsLink}
              onChangeText={setMapsLink}
              placeholder="Paste Google Maps share link or coordinates"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              className="ml-2.5 flex-1 text-sm font-medium text-slate-900"
            />
          </View>

          <Pressable
            onPress={useMapsLink}
            className="mt-2.5 h-11 flex-row items-center justify-center rounded-xl border border-[#E8DDF0] bg-[#F6F0FA]"
          >
            <Ionicons
              name="navigate-outline"
              size={16}
              color={COLORS.purple}
            />
            <Text className="ml-2 text-xs font-bold text-[#230A43]">
              Use Maps link
            </Text>
          </Pressable>
        </View>
      </View>

      {/* MAP */}

      <View className="flex-1">
        <LeafletMap
          latitude={selectedLocation.latitude}
          longitude={selectedLocation.longitude}
          serviceable={isServiceable}
          onLocationSelected={selectLocation}
        />

        {/* CENTER MARKER */}

        <View
          pointerEvents="none"
          className="absolute left-1/2 top-1/2 -ml-6 -mt-11 h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-white shadow-md"
        >
          <Ionicons
            name="location"
            size={30}
            color={isServiceable ? COLORS.green : COLORS.red}
          />
        </View>
      </View>

      {/* BOTTOM PANEL */}

      <View className="rounded-t-[28px] border-t border-slate-200 bg-white px-4 pb-5 pt-4 shadow-lg">
        {/* SERVICE STATUS */}

        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Scan operator will visit
          </Text>

          {loadingScanners ? (
            <View className="flex-row items-center rounded-full bg-[#F6F0FA] px-3 py-1">
              <ActivityIndicator size="small" color={COLORS.purple} />

              <Text className="ml-2 text-xs font-semibold text-[#230A43]">
                Checking...
              </Text>
            </View>
          ) : isServiceable ? (
            <View className="flex-row items-center rounded-full bg-[#ECFDF5] px-3 py-1">
              <Ionicons
                name="checkmark-circle-outline"
                size={15}
                color={COLORS.green}
              />

              <Text className="ml-1 text-xs font-bold text-[#159A62]">
                Serviceable
              </Text>
            </View>
          ) : (
            <View className="flex-row items-center rounded-full bg-[#FEF2F2] px-3 py-1">
              <Ionicons
                name="close-circle-outline"
                size={15}
                color={COLORS.red}
              />

              <Text className="ml-1 text-xs font-bold text-[#D94B63]">
                Not serviceable
              </Text>
            </View>
          )}
        </View>

        {/* ADDRESS */}

        <View className="flex-row items-center rounded-2xl border border-slate-200 bg-[#F7F7F9] p-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-[#FFFBEB]">
            <Ionicons
              name="location-outline"
              size={21}
              color={COLORS.goldIcon}
            />
          </View>

          <View className="ml-3 flex-1">
            <Text
              numberOfLines={2}
              className="text-sm font-bold text-slate-900"
            >
              {address}
            </Text>

            <Text className="mt-0.5 text-xs text-slate-500">
              {city || "Selected location"}
            </Text>
          </View>
        </View>

        {/* NEAREST SCANNER */}

        {nearestScanner && nearestDistance !== null ? (
          <View className="mt-2.5 flex-row items-center rounded-2xl border border-[#E8DDF0] bg-[#F6F0FA] px-3.5 py-2.5">
            <View className="h-8 w-8 items-center justify-center rounded-lg bg-white">
              <Ionicons name="scan-outline" size={17} color={COLORS.purple} />
            </View>

            <Text className="ml-2.5 flex-1 text-xs font-medium text-slate-600">
              Nearest scanner:{" "}
              <Text className="font-bold text-slate-900">
                {nearestScanner.deviceId}
              </Text>
            </Text>

            <View className="rounded-full bg-[#FFFBEB] px-2.5 py-1">
              <Text className="text-xs font-bold text-[#795B0A]">
                {nearestDistance.toFixed(1)} km
              </Text>
            </View>
          </View>
        ) : null}

        {/* ERROR */}

        {locationError ? (
          <View className="mt-2.5 flex-row items-center rounded-xl bg-[#FEF2F2] px-3 py-2">
            <Ionicons
              name="alert-circle-outline"
              size={16}
              color={COLORS.red}
            />
            <Text className="ml-2 flex-1 text-xs font-semibold text-[#D94B63]">
              {locationError}
            </Text>
          </View>
        ) : null}

        {/* CONTINUE */}

        <Pressable
          disabled={!isServiceable}
          onPress={continueBooking}
          className={`mt-3.5 h-12 flex-row items-center justify-center rounded-2xl shadow-sm ${
            isServiceable ? "bg-[#230A43]" : "bg-slate-200"
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              isServiceable ? "text-white" : "text-slate-400"
            }`}
          >
            {isServiceable ? "Continue" : "Location Not Serviceable"}
          </Text>

          {isServiceable ? (
            <Ionicons
              name="arrow-forward"
              size={18}
              color={COLORS.gold}
              style={{ marginLeft: 8 }}
            />
          ) : null}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}