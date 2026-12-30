import React, { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { ordersApi } from "../../services/api";
import type { OrderRecord } from "../../services/api";
import { useAuth } from "../../services/AuthContext";
import { AppLogo } from "../../components/AppLogo";
import { ScannerLoader } from "../../components/ScannerLoader";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  gold: "#E5B84B",
  goldIcon: "#9A7314",
  green: "#159A62",
  red: "#D94B63",
};

const DEFAULT_CATEGORIES = ["Crown", "Bridge", "Aligner", "Implant"];
const PRODUCTION_STAGES = [
  "Received",
  "Designing",
  "Printing",
  "Metalist",
  "Ceramist",
  "QC",
  "Dispatch",
  "Delivered",
];

const PROGRESS_FALLBACKS: Record<string, number> = {
  placed: 10,
  received: 15,
  accepted: 20,
  designing: 35,
  printing: 50,
  metalist: 65,
  ceramist: 75,
  qc: 85,
  dispatch: 95,
  completed: 100,
  delivered: 100,
};

function formatDate(value?: string) {
  if (!value) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getCurrentStage(order: OrderRecord) {
  if (order.status?.toLowerCase() === "rejected") return "Rejected";

  const productionStage = order.production?.currentStage;
  if (productionStage && PRODUCTION_STAGES.includes(productionStage)) {
    return productionStage;
  }

  const status = order.status?.toLowerCase();
  if (status === "placed" || status === "accepted") return "Received";
  if (status === "completed") return "Dispatch";

  const matchingStage = PRODUCTION_STAGES.find(
    (stage) => stage.toLowerCase() === status,
  );
  return matchingStage || "Received";
}

function getProgress(order: OrderRecord) {
  const stage = getCurrentStage(order);
  const production = order.production;
  const stageProgress = [
    production?.designer,
    production?.printing,
    production?.metalist,
    production?.ceramist,
    production?.qc,
    production?.dispatch,
  ].reduce((total, item) => {
    if (item?.completedAt) return total + 1;
    if (item?.startedAt || item?.assignedAt) return total + 0.5;
    return total;
  }, 0);
  const computedPct = Math.round((stageProgress / 6) * 100);
  const fallbackPct = Math.max(
    PROGRESS_FALLBACKS[production?.currentStage?.trim().toLowerCase() || ""] || 0,
    PROGRESS_FALLBACKS[order.status?.trim().toLowerCase() || ""] || 0,
  );

  return {
    stage,
    percentage: Math.max(computedPct, fallbackPct),
  };
}

function formatOrderCode(order: OrderRecord) {
  if (order.orderId) return `#${order.orderId}`;
  if (order._id) return `#CASE-${order._id.slice(-6).toUpperCase()}`;
  return "#CASE-ID unavailable";
}

function getProductLabel(order: OrderRecord) {
  return order.product?.trim() || "Product not provided";
}

function categoryMatches(order: OrderRecord, category: string) {
  if (category === "All") return true;
  const product = getProductLabel(order).toLowerCase();
  if (DEFAULT_CATEGORIES.includes(category)) {
    return product.includes(category.toLowerCase());
  }
  return product === category.toLowerCase();
}

function searchMatches(order: OrderRecord, query: string) {
  const search = query.trim().toLowerCase().replace(/^#/, "");
  if (!search) return true;

  const searchableText = [
    order.patientName,
    order.orderId,
    order._id,
    order.product,
    order.clinic,
    order.branch,
    formatOrderCode(order).replace(/^#/, ""),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return searchableText.includes(search);
}

function BrandBadge() {
  return (
    <View className="h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-100 bg-white">
      <AppLogo size={42} />
    </View>
  );
}

export default function OrdersScreen() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadOrders = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);

    try {
      setLoadError(null);
      const result = await ordersApi.getOrders();
      result.sort((first, second) => {
        const firstCreated = first.createdAt
          ? new Date(first.createdAt).getTime()
          : 0;
        const secondCreated = second.createdAt
          ? new Date(second.createdAt).getTime()
          : 0;
        return secondCreated - firstCreated;
      });
      setOrders(result);
    } catch (error) {
      console.error("Unable to load local order history:", error);
      setLoadError(
        error instanceof Error
          ? error.message
          : "Unable to load order history.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOrders();
    }, [loadOrders]),
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadOrders(false);
    } finally {
      setRefreshing(false);
    }
  }, [loadOrders]);

  const categories = useMemo(() => {
    const dynamicCategories = Array.from(
      new Set(
        orders
          .map((order) => order.product?.trim())
          .filter((product): product is string => Boolean(product))
          .filter(
            (product) =>
              !DEFAULT_CATEGORIES.some((category) =>
                product.toLowerCase().includes(category.toLowerCase()),
              ),
          ),
      ),
    );

    return ["All", ...DEFAULT_CATEGORIES, ...dynamicCategories];
  }, [orders]);

  const filteredOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          categoryMatches(order, activeCategory) &&
          searchMatches(order, searchQuery),
      ),
    [activeCategory, orders, searchQuery],
  );

  const organizationName =
    user?.organizationName?.trim() || user?.name?.trim() || "Your clinic";
  const subtitle = user?.city?.trim()
    ? `${organizationName} · ${user.city.trim()}`
    : `Orders for ${organizationName}`;

  const openOrder = (order: OrderRecord) => {
    const id = order.orderId || order._id;
    if (!id) return;
    router.push({
      pathname: "/order/[id]",
      params: { id },
    });
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top", "bottom"]}>
        <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />
        <View className="flex-1 items-center justify-center p-6">
          <BrandBadge />
          <View className="mt-3.5 h-11 w-11 items-center justify-center rounded-2xl bg-purple-50">
            <Ionicons name="cube-outline" size={22} color={COLORS.purple} />
          </View>
          <ScannerLoader
            label="Loading orders..."
            size={56}
            tintColor={COLORS.purple}
            style={{ marginTop: 12 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      {/* Header matching Profile */}
      <View className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-2">
        <View className="min-w-0 flex-1 flex-row items-center">
          <BrandBadge />
          <View className="ml-3 min-w-0 flex-1">
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="text-[22px] font-extrabold tracking-tight text-slate-900"
            >
              Orders
            </Text>
            <Text
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              className="mt-0.5 text-xs text-slate-500"
            >
              {subtitle}
            </Text>
          </View>
        </View>

        <View className="shrink-0 flex-row items-center rounded-full border border-slate-100 bg-white px-3 py-1.5">
          <View className="mr-1.5 h-2 w-2 rounded-full bg-[#159A62]" />
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            className="text-xs font-semibold text-[#159A62]"
          >
            Live
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.purple}
            colors={[COLORS.purple]}
          />
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
      >
        <View className="mx-auto w-full max-w-[560px]">
          <Pressable
            onPress={() => router.push("/order/place")}
            accessibilityRole="button"
            className="mt-2 h-12 flex-row items-center justify-center rounded-2xl bg-[#230A43] active:opacity-95"
          >
            <Ionicons name="add-circle-outline" size={19} color={COLORS.white} />
            <Text
              maxFontSizeMultiplier={1.15}
              className="ml-2 text-sm font-bold text-white"
            >
              Place Order
            </Text>
          </Pressable>

          {/* Search Bar */}
          <View className="mt-3 h-12 flex-row items-center rounded-2xl border border-slate-100 bg-white px-3.5">
            <Ionicons name="search-outline" size={19} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search patient, order ID, product..."
              placeholderTextColor="#94A3B8"
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              maxFontSizeMultiplier={1.15}
              className="ml-2.5 min-w-0 flex-1 text-sm font-medium text-slate-900"
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
                className="ml-2 h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 active:opacity-80"
              >
                <Ionicons name="close" size={16} color="#64748B" />
              </Pressable>
            ) : null}
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 14, paddingRight: 4 }}
          >
            {categories.map((category) => {
              const selected = category === activeCategory;
              return (
                <Pressable
                  key={category}
                  onPress={() => setActiveCategory(category)}
                  className={`mr-2 min-h-[38px] justify-center rounded-full border px-4 ${
                    selected
                      ? "border-[#230A43] bg-[#230A43]"
                      : "border-slate-100 bg-white"
                  }`}
                >
                  <Text
                    maxFontSizeMultiplier={1.1}
                    numberOfLines={1}
                    className={`text-xs ${
                      selected
                        ? "font-bold text-white"
                        : "font-semibold text-slate-500"
                    }`}
                  >
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text
            maxFontSizeMultiplier={1.15}
            className="mb-2 mt-1 px-1 text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Order history
          </Text>

          {loadError ? (
            <View className="items-center rounded-2xl border border-dashed border-red-200 bg-white px-5 py-8">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
                <Ionicons
                  name="alert-circle-outline"
                  size={25}
                  color={COLORS.red}
                />
              </View>
              <Text className="mt-3 text-sm font-bold text-slate-900">
                Order history unavailable
              </Text>
              <Text className="mt-1 text-center text-xs leading-5 text-slate-500">
                {loadError}
              </Text>
              <Pressable
                onPress={() => void loadOrders()}
                className="mt-4 h-11 items-center justify-center rounded-2xl bg-[#230A43] px-5 active:opacity-95"
              >
                <Text className="text-xs font-bold text-white">Try again</Text>
              </Pressable>
            </View>
          ) : filteredOrders.length === 0 ? (
            <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-purple-50">
                <Ionicons
                  name={searchQuery.trim() ? "search-outline" : "cube-outline"}
                  size={25}
                  color={COLORS.purple}
                />
              </View>
              <Text className="mt-3 text-sm font-bold text-slate-900">
                {orders.length === 0
                  ? "No orders yet"
                  : searchQuery.trim()
                    ? "No orders found"
                    : "No matching orders"}
              </Text>
              <Text className="mt-1 text-center text-xs leading-5 text-slate-500">
                {orders.length === 0
                  ? "Orders placed from this device will appear here."
                  : searchQuery.trim()
                    ? `No orders match "${searchQuery.trim()}".`
                    : `There are no orders in the ${activeCategory} category.`}
              </Text>
              {searchQuery.trim() ? (
                <Pressable
                  onPress={() => setSearchQuery("")}
                  className="mt-4 h-11 items-center justify-center rounded-2xl bg-[#230A43] px-5 active:opacity-95"
                >
                  <Text className="text-xs font-bold text-white">
                    Clear search
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View className="gap-3">
              {filteredOrders.map((order, index) => {
                const progress = getProgress(order);
                const deliveredDate = formatDate(order.deliveredAt);
                const dueDate = formatDate(order.deliveryDate);
                const dateLabel = deliveredDate
                  ? `Delivered ${deliveredDate}`
                  : dueDate
                    ? `Due ${dueDate}`
                    : "Delivery date not provided";
                const statusColor =
                  progress.stage === "Rejected"
                    ? COLORS.red
                    : progress.stage === "Delivered"
                      ? COLORS.green
                      : COLORS.purple;
                const canOpen = Boolean(order.orderId);

                return (
                  <Pressable
                    key={order._id || order.orderId || `${index}`}
                    disabled={!canOpen}
                    onPress={() => openOrder(order)}
                    className="overflow-hidden rounded-2xl border border-slate-100 bg-white active:opacity-95"
                  >
                    <View className="flex-row items-center justify-between px-4 pt-4">
                      <Text
                        maxFontSizeMultiplier={1.15}
                        numberOfLines={1}
                        className="mr-2 min-w-0 flex-1 text-sm font-extrabold text-slate-900"
                      >
                        {formatOrderCode(order)}
                      </Text>
                      <View className="max-w-[55%] shrink-0 rounded-full bg-purple-50 px-3 py-1">
                        <Text
                          maxFontSizeMultiplier={1.1}
                          numberOfLines={1}
                          className="text-[11px] font-bold text-[#230A43]"
                        >
                          {getProductLabel(order)}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center px-4 pt-3">
                      <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50">
                        <Ionicons
                          name="person-outline"
                          size={19}
                          color={COLORS.purple}
                        />
                      </View>
                      <View className="ml-3 min-w-0 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-sm font-bold text-slate-900"
                        >
                          {order.patientName || "Patient name not provided"}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="mt-0.5 text-xs text-slate-500"
                        >
                          {[order.clinic, order.branch]
                            .filter(Boolean)
                            .join(" · ") || "Clinic not provided"}
                        </Text>
                      </View>
                    </View>

                    <View className="px-4 pt-4">
                      <View className="mb-2 flex-row items-center justify-between">
                        <View className="min-w-0 flex-1 flex-row items-center">
                          <View
                            style={{ backgroundColor: statusColor }}
                            className="mr-2 h-2 w-2 rounded-full"
                          />
                          <Text
                            numberOfLines={1}
                            className="text-xs font-bold text-slate-900"
                          >
                            {progress.stage}
                          </Text>
                        </View>
                        <Text className="ml-2 text-xs font-bold text-slate-500">
                          {progress.percentage}%
                        </Text>
                      </View>

                      <View className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <View
                          style={{
                            width: `${progress.percentage}%`,
                            backgroundColor: statusColor,
                          }}
                          className="h-2 rounded-full"
                        />
                      </View>
                    </View>

                    <View className="ml-[68px] mt-3.5 border-t border-slate-100" />

                    <View className="flex-row items-center justify-between px-4 py-3">
                      <View className="mr-2 min-w-0 flex-1 flex-row items-center">
                        <Ionicons
                          name={
                            deliveredDate
                              ? "checkmark-circle-outline"
                              : "calendar-outline"
                          }
                          size={15}
                          color={deliveredDate ? COLORS.green : "#64748B"}
                        />
                        <Text
                          numberOfLines={1}
                          className="ml-1.5 min-w-0 flex-1 text-xs text-slate-500"
                        >
                          {dateLabel}
                        </Text>
                      </View>

                      <View className="shrink-0 flex-row items-center">
                        <Text
                          className={`text-xs font-bold ${
                            canOpen ? "text-[#230A43]" : "text-slate-400"
                          }`}
                        >
                          Details
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={15}
                          color={canOpen ? COLORS.purple : "#94A3B8"}
                        />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Footer matching Profile */}
          <View className="items-center pb-5 pt-8">
            <AppLogo size={156} />
            <Text className="mt-2 text-[10px] text-slate-400">
              Digital dentistry. Connected workflow.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}