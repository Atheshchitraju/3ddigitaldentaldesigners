import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";

import {
  ApiRequestError,
  ordersApi,
} from "../../services/api";
import type { OrderRecord } from "../../services/api";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleSoft: "#F6F0FA",
  purpleBorder: "#E8DDF0",
  text: "#171717",
  secondary: "#737373",
  muted: "#A3A3A3",
  border: "#E5E7EB",
  green: "#159A62",
  greenSoft: "#ECFDF5",
  red: "#D94B63",
  redSoft: "#FEF2F2",
};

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

function getOrderLoadError(error: unknown) {
  if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
    return "Sign in with the customer account that placed this order to view its details.";
  }

  return error instanceof Error ? error.message : "Unable to load this order.";
}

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

  return (
    PRODUCTION_STAGES.find((stage) => stage.toLowerCase() === status) ||
    "Received"
  );
}

function getStageTimestamp(order: OrderRecord, stage: string) {
  const production = order.production;
  const stageData =
    stage === "Designing"
      ? production?.designer
      : stage === "Printing"
        ? production?.printing
        : stage === "Metalist"
          ? production?.metalist
          : stage === "Ceramist"
            ? production?.ceramist
            : stage === "QC"
              ? production?.qc
              : stage === "Dispatch"
                ? production?.dispatch
                : undefined;

  const timestamp =
    stageData?.completedAt || stageData?.startedAt || stageData?.assignedAt;
  if (timestamp) return timestamp;

  const activity = production?.activity
    ?.filter((item) => item.stage?.toLowerCase() === stage.toLowerCase())
    .sort((first, second) => {
      const firstTime = first.createdAt
        ? new Date(first.createdAt).getTime()
        : 0;
      const secondTime = second.createdAt
        ? new Date(second.createdAt).getTime()
        : 0;
      return secondTime - firstTime;
    })[0];

  return activity?.createdAt;
}

function formatOrderCode(order: OrderRecord) {
  if (order.orderId) return `#${order.orderId}`;
  if (order._id) return `#CASE-${order._id.slice(-6).toUpperCase()}`;
  return "#CASE-ID unavailable";
}

function SpecItem({
  label,
  value,
  lastInRow = false,
}: {
  label: string;
  value: string;
  lastInRow?: boolean;
}) {
  return (
    <View
      style={[
        styles.specItem,
        lastInRow && styles.specItemLast,
      ]}
    >
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export default function OrderDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const orderId = Array.isArray(params.id) ? params.id[0] : params.id || "";
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [progressNotice, setProgressNotice] = useState<string | null>(null);
  const requestInProgress = useRef(false);
  const hasOrderLoaded = useRef(false);

  const loadOrder = useCallback(async (showLoading = false) => {
    if (!orderId) {
      setLoadError("This order link does not include an order ID.");
      setLoading(false);
      return;
    }

    if (requestInProgress.current) return;
    requestInProgress.current = true;
    if (showLoading) setLoading(true);

    try {
      const savedOrder = await ordersApi.getSavedOrderById(orderId);
      if (savedOrder) {
        hasOrderLoaded.current = true;
        setOrder(savedOrder);
      }

      const liveOrder = await ordersApi.refreshOrderProgress(orderId);
      setOrder((currentOrder) => {
        hasOrderLoaded.current = true;
        return {
          ...(savedOrder || currentOrder || {}),
          ...liveOrder,
          production: liveOrder.production,
        };
      });
      setProgressNotice(null);
      setLoadError(null);
    } catch (error) {
      console.error("Unable to load order tracking:", error);

      if (
        error instanceof ApiRequestError &&
        (error.status === 401 || error.status === 403)
      ) {
        setProgressNotice(
          "Sign in with the customer account that placed this order to view live progress.",
        );
        setLoadError(
          hasOrderLoaded.current ? null : getOrderLoadError(error),
        );
      } else {
        setProgressNotice(null);
        setLoadError(
          hasOrderLoaded.current ? null : getOrderLoadError(error),
        );
      }
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [orderId]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadOrder();
    } finally {
      setRefreshing(false);
    }
  }, [loadOrder]);

  useFocusEffect(
    useCallback(() => {
      void loadOrder(true);
      const refreshInterval = setInterval(() => {
        void loadOrder();
      }, 15_000);

      return () => clearInterval(refreshInterval);
    }, [loadOrder]),
  );

  const stage = order ? getCurrentStage(order) : "Received";
  const currentStageIndex = PRODUCTION_STAGES.indexOf(stage);
  const isRejected = stage === "Rejected";

  const timeline = useMemo(() => {
    if (!order) return [];
    return PRODUCTION_STAGES.map((stageName, index) => {
      const done =
        !isRejected &&
        (currentStageIndex > index ||
          (currentStageIndex === PRODUCTION_STAGES.length - 1 &&
            index === PRODUCTION_STAGES.length - 1));
      const active =
        !isRejected &&
        currentStageIndex === index &&
        currentStageIndex < PRODUCTION_STAGES.length - 1;
      let rawDate: string | undefined;

      if (stageName === "Received") {
        rawDate = order.createdAt;
      } else if (stageName === "Delivered") {
        rawDate =
          order.deliveredAt || order.production?.delivery?.deliveredAt;
      } else {
        rawDate = getStageTimestamp(order, stageName);
      }

      return {
        stageName,
        done,
        active,
        date: formatDate(rawDate),
      };
    });
  }, [currentStageIndex, isRejected, order]);

  const statusLabel =
    order?.status || order?.production?.currentStage || "Placed";
  const statusColor =
    statusLabel.toLowerCase() === "delivered"
      ? COLORS.green
      : statusLabel.toLowerCase() === "rejected"
        ? COLORS.red
        : COLORS.purple;
  const deliveredDate = formatDate(
    order?.deliveredAt || order?.production?.delivery?.deliveredAt,
  );
  const dueDate = formatDate(order?.deliveryDate);

  const contactSupport = () => {
    Alert.alert(
      "Support contact unavailable",
      "The current order data does not include a support email or phone number. Please contact your clinic or lab team.",
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={COLORS.purple} />
          <Text style={styles.loadingText}>Loading order details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={21} color={COLORS.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {order ? formatOrderCode(order) : "Order details"}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {order?.product || "Restoration type not provided"}
          </Text>
        </View>
        {order ? (
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor:
                  statusColor === COLORS.green
                    ? COLORS.greenSoft
                    : statusColor === COLORS.red
                      ? COLORS.redSoft
                      : COLORS.purpleSoft,
                borderColor:
                  statusColor === COLORS.green
                    ? "#B7E4CE"
                    : statusColor === COLORS.red
                      ? "#FECACA"
                      : COLORS.purpleBorder,
              },
            ]}
          >
            <Text
              style={[styles.statusBadgeText, { color: statusColor }]}
              numberOfLines={1}
            >
              {statusLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.purple}
            colors={[COLORS.purple]}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {progressNotice ? (
          <View style={styles.progressNotice}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={COLORS.purple}
            />
            <Text style={styles.progressNoticeText}>{progressNotice}</Text>
          </View>
        ) : null}

        {loadError ? (
          <View style={styles.stateCard}>
            <View style={styles.errorIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={25}
                color={COLORS.red}
              />
            </View>
            <Text style={styles.stateTitle}>
              Order unavailable
            </Text>
            <Text style={styles.stateDescription}>{loadError}</Text>
            <Pressable
              onPress={() => void loadOrder(true)}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : order ? (
          <>
            <View style={styles.summaryCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>Patient & clinical specs</Text>
              </View>

              <View style={styles.specRow}>
                <SpecItem label="Patient / case" value={order.patientName || "Not provided"} />
                <SpecItem
                  label="Patient age"
                  value={
                    typeof order.patientAge === "number"
                      ? `${order.patientAge} years`
                      : "Not provided"
                  }
                  lastInRow
                />
              </View>
              <View style={styles.specRow}>
                <SpecItem
                  label="Tooth number(s)"
                  value={
                    order.selectedTeeth?.length
                      ? order.selectedTeeth.join(", ")
                      : "Not provided"
                  }
                />
                <SpecItem label="Shade" value={order.shade || "Not provided"} lastInRow />
              </View>
              <View style={styles.specRow}>
                <SpecItem label="Margin" value="Not provided" />
                <SpecItem
                  label="Restoration"
                  value={order.product || "Not provided"}
                  lastInRow
                />
              </View>
              <View style={[styles.specRow, styles.specRowLast]}>
                <SpecItem
                  label={deliveredDate ? "Delivered" : "Due date"}
                  value={
                    deliveredDate ||
                    dueDate ||
                    "Not provided"
                  }
                />
                <SpecItem
                  label="Clinic / lab"
                  value={
                    [order.clinic, order.branch].filter(Boolean).join(" · ") ||
                    "Not provided"
                  }
                  lastInRow
                />
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="document-attach-outline"
                    size={18}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>Scan & CAD files</Text>
              </View>
              <View style={styles.filePlaceholder}>
                <View style={styles.fileIcon}>
                  <Ionicons
                    name="attach-outline"
                    size={20}
                    color={COLORS.secondary}
                  />
                </View>
                <View style={styles.fileCopy}>
                  <Text style={styles.fileName}>Files not provided</Text>
                  <Text style={styles.fileMeta}>
                    The current order API does not include file attachments.
                  </Text>
                </View>
              </View>
              <View style={styles.fileFallbackRow}>
                <Text style={styles.fileFallbackLabel}>Scan / CAD files</Text>
                <Text style={styles.fileFallbackValue}>Not provided</Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="git-branch-outline"
                    size={18}
                    color={COLORS.purple}
                  />
                </View>
                <View style={styles.timelineHeadingCopy}>
                  <Text style={styles.sectionTitle}>Production timeline</Text>
                  <Text style={styles.timelineCurrent}>
                    {isRejected ? "Order rejected" : `Current stage: ${stage}`}
                  </Text>
                </View>
              </View>

              <View style={styles.timelineList}>
                {timeline.map((item, index) => {
                  const isLast = index === timeline.length - 1;
                  return (
                    <View key={item.stageName} style={styles.timelineRow}>
                      <View style={styles.timelineRail}>
                        <View
                          style={[
                            styles.timelineDot,
                            item.done && styles.timelineDotDone,
                            item.active && styles.timelineDotActive,
                          ]}
                        >
                          {item.done ? (
                            <Ionicons
                              name="checkmark"
                              size={12}
                              color={COLORS.white}
                            />
                          ) : null}
                        </View>
                        {!isLast ? (
                          <View
                            style={[
                              styles.timelineLine,
                              item.done && styles.timelineLineDone,
                            ]}
                          />
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.timelineItemCopy,
                          isLast && styles.timelineItemCopyLast,
                        ]}
                      >
                        <Text
                          style={[
                            styles.timelineStage,
                            item.active && styles.timelineStageActive,
                            item.done && styles.timelineStageDone,
                          ]}
                        >
                          {item.stageName}
                        </Text>
                        <Text style={styles.timelineDate}>
                          {item.date || "Date not provided"}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="time-outline"
                    size={18}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>Production activity</Text>
              </View>
              {order.production?.activity?.length ? (
                [...order.production.activity]
                  .sort((first, second) =>
                    new Date(second.createdAt || 0).getTime() -
                    new Date(first.createdAt || 0).getTime(),
                  )
                  .map((item, index) => (
                    <View
                      key={`${item.stage || "stage"}-${item.createdAt || index}`}
                      style={styles.activityRow}
                    >
                      <Text style={styles.activityStage}>
                        {item.stage || "Production"}
                      </Text>
                      <Text style={styles.activityAction}>
                        {item.action || "Updated"}
                      </Text>
                      {item.note ? (
                        <Text style={styles.activityNote}>{item.note}</Text>
                      ) : null}
                      <Text style={styles.activityMeta}>
                        {[formatDate(item.createdAt)]
                          .filter(Boolean)
                          .join(" · ") || "Timestamp not provided"}
                      </Text>
                    </View>
                  ))
              ) : (
                <Text style={styles.fileFallbackValue}>No production activity yet.</Text>
              )}
            </View>

            {order.notes ? (
              <View style={styles.summaryCard}>
                <View style={styles.sectionHeading}>
                  <View style={styles.sectionIcon}>
                    <Ionicons
                      name="chatbox-ellipses-outline"
                      size={18}
                      color={COLORS.purple}
                    />
                  </View>
                  <Text style={styles.sectionTitle}>Order notes</Text>
                </View>
                <Text style={styles.notesText}>{order.notes}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable
          onPress={contactSupport}
          style={styles.supportButton}
          accessibilityRole="button"
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={18}
            color={COLORS.white}
          />
          <Text style={styles.supportButtonText}>Contact support</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 42,
    height: 42,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: COLORS.background,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    marginHorizontal: 8,
  },
  headerTitle: {
    maxWidth: "100%",
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  headerSubtitle: {
    maxWidth: "100%",
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 2,
  },
  statusBadge: {
    maxWidth: 98,
    minHeight: 30,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 18,
  },
  progressNotice: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
    backgroundColor: COLORS.purpleSoft,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  progressNoticeText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.purple,
    fontSize: 12,
    lineHeight: 18,
  },
  summaryCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    marginBottom: 12,
    shadowColor: "#171717",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.purpleSoft,
    marginRight: 10,
  },
  sectionTitle: {
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  specRow: {
    flexDirection: "row",
    marginBottom: 13,
  },
  specRowLast: {
    marginBottom: 0,
  },
  specItem: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  specItemLast: {
    paddingRight: 0,
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: "#F0EDF2",
  },
  specLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "600",
  },
  specValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  filePlaceholder: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: "#FAFAFB",
  },
  fileIcon: {
    width: 38,
    height: 38,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#F0EDF2",
    marginRight: 10,
  },
  fileCopy: {
    flex: 1,
    minWidth: 0,
  },
  fileName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  fileMeta: {
    color: COLORS.secondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  fileFallbackRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  fileFallbackLabel: {
    color: COLORS.secondary,
    fontSize: 11,
  },
  fileFallbackValue: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  timelineHeadingCopy: {
    flex: 1,
    minWidth: 0,
  },
  timelineCurrent: {
    color: COLORS.purple,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 3,
  },
  timelineList: {
    marginTop: 1,
  },
  activityRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    paddingBottom: 10,
  },
  activityStage: {
    color: COLORS.purple,
    fontSize: 10,
    fontWeight: "800",
  },
  activityAction: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 3,
  },
  activityNote: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 3,
  },
  activityMeta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },
  timelineRow: {
    minHeight: 50,
    flexDirection: "row",
  },
  timelineRail: {
    width: 22,
    alignItems: "center",
    marginRight: 10,
  },
  timelineDot: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#D6D3D9",
    backgroundColor: COLORS.white,
    zIndex: 1,
  },
  timelineDotDone: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.green,
  },
  timelineDotActive: {
    width: 18,
    height: 18,
    borderWidth: 4,
    borderColor: COLORS.purpleBorder,
    backgroundColor: COLORS.purple,
  },
  timelineLine: {
    position: "absolute",
    top: 19,
    bottom: -1,
    width: 2,
    backgroundColor: "#E7E5E9",
  },
  timelineLineDone: {
    backgroundColor: "#9BD4B8",
  },
  timelineItemCopy: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 12,
  },
  timelineItemCopyLast: {
    paddingBottom: 0,
  },
  timelineStage: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  timelineStageActive: {
    color: COLORS.purple,
    fontWeight: "800",
  },
  timelineStageDone: {
    color: COLORS.green,
    fontWeight: "700",
  },
  timelineDate: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
  },
  notesText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  supportButton: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: COLORS.purple,
  },
  supportButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 10,
  },
  stateCard: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 28,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  errorIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.redSoft,
  },
  stateTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 14,
  },
  stateDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 7,
  },
  primaryButton: {
    minWidth: 132,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: COLORS.purple,
    marginTop: 18,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
});
