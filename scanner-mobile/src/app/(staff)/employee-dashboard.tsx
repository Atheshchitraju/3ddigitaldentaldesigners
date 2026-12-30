import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppLogo } from "../../components/AppLogo";
import { useStaffAuth } from "../../services/StaffAuthContext";
import {
  EmployeeDashboard,
  OrderRecord,
  StaffApiError,
  staffApi,
} from "../../services/staffApi";

type DepartmentStage =
  | "design"
  | "printing"
  | "metalist"
  | "ceramist"
  | "qc"
  | "dispatch";

function stageForDepartment(department?: string): DepartmentStage | null {
  switch (department) {
    case "Designer": return "design";
    case "Printer": return "printing";
    case "Metalist": return "metalist";
    case "Ceramist": return "ceramist";
    case "QC": return "qc";
    case "Dispatch": return "dispatch";
    default: return null;
  }
}

function stageKey(stage: DepartmentStage) {
  if (stage === "design") return "designer";
  return stage;
}

export default function EmployeeDashboardScreen() {
  const { token, profile } = useStaffAuth();
  const [dashboard, setDashboard] = useState<EmployeeDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [adminBlocked, setAdminBlocked] = useState(false);

  const loadDashboard = useCallback(async (refresh = false) => {
    if (!token) return;
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setMessage("");
    setAdminBlocked(false);

    try {
      const result = await staffApi.getEmployeeDashboard(token);
      setDashboard(result);
    } catch (error) {
      if (error instanceof StaffApiError && error.status === 403) {
        setAdminBlocked(true);
      } else {
        setMessage(
          error instanceof Error ? error.message : "Unable to load the dashboard.",
        );
      }
      setDashboard(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const runStageAction = async (
    order: OrderRecord,
    action: "start" | "complete",
  ) => {
    if (!token || !order.orderId) return;
    const stage = stageForDepartment(dashboard?.employee.department);
    if (!stage) return;

    setMessage("");
    try {
      const result =
        action === "start"
          ? await staffApi.startStage(token, order.orderId, stage)
          : await staffApi.completeStage(token, order.orderId, stage);
      setMessage(result.message);
      await loadDashboard(true);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The stage action failed.",
      );
    }
  };

  const employee = dashboard?.employee || profile;
  const stage = stageForDepartment(employee?.department);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.staffHeader}>
        <AppLogo size={36} />
        <Text style={styles.title}>Employee Dashboard</Text>
      </View>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadDashboard(true)}
          />
        }
        contentContainerStyle={styles.scroll}
      >
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color="#230A43" />
          </View>
        ) : adminBlocked ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              This account has Admin role access and cannot open the employee dashboard.
            </Text>
          </View>
        ) : dashboard ? (
          <>
            <View style={styles.profileCard}>
              <Text style={styles.employeeName}>{dashboard.employee.name}</Text>
              <Text style={styles.detail}>{dashboard.employee.employeeId}</Text>
              <Text style={styles.detail}>{dashboard.employee.department}</Text>
            </View>

            <View style={styles.statsRow}>
              {[
                ["Total", dashboard.statistics.total],
                ["New", dashboard.statistics.new],
                ["Pending", dashboard.statistics.pending],
                ["Completed", dashboard.statistics.completed],
              ].map(([label, value]) => (
                <View key={String(label)} style={styles.statCard}>
                  <Text style={styles.statValue}>{String(value)}</Text>
                  <Text style={styles.statLabel}>{String(label)}</Text>
                </View>
              ))}
            </View>

            {message ? (
              <View style={styles.messageBox}>
                <Text style={styles.messageText}>{message}</Text>
              </View>
            ) : null}

            {dashboard.orders.map((order) => {
              const key = stage ? stageKey(stage) : "";
              const stageInfo = key
                ? (order.production as Record<string, unknown> | undefined)?.[key] as
                  | { startedAt?: string; completedAt?: string }
                  | undefined
                : undefined;

              const hasStarted = !!stageInfo?.startedAt;
              const isComplete = !!stageInfo?.completedAt;

              return (
                <View key={order.orderId || order._id} style={styles.orderCard}>
                  <Text style={styles.orderId}>{order.orderId || order._id}</Text>
                  <Text style={styles.orderText}>
                    {order.patientName || "Patient"} · {order.product || "Product"}
                  </Text>
                  <Text style={styles.orderText}>
                    Status: {order.status || "Placed"}
                  </Text>

                  {stage && !isComplete ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        style={[styles.actionButton, styles.startButton]}
                        disabled={hasStarted}
                        onPress={() => void runStageAction(order, "start")}
                      >
                        <Text style={styles.actionText}>
                          {hasStarted ? "Started" : "Start Stage"}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={[styles.actionButton, styles.completeButton]}
                        disabled={!hasStarted}
                        onPress={() => void runStageAction(order, "complete")}
                      >
                        <Text style={styles.completeText}>Complete Stage</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}

            {dashboard.orders.length === 0 ? (
              <Text style={styles.emptyText}>No assigned orders.</Text>
            ) : null}
          </>
        ) : (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{message}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F7F9" },
  staffHeader: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  scroll: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 30 },
  title: { color: "#230A43", fontSize: 24, fontWeight: "900", marginLeft: 10 },
  loading: { height: 180, alignItems: "center", justifyContent: "center" },
  profileCard: {
    borderRadius: 16,
    backgroundColor: "#230A43",
    padding: 18,
  },
  employeeName: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  detail: { color: "#E5B84B", fontSize: 13, fontWeight: "700", marginTop: 6 },
  statsRow: { flexDirection: "row", marginTop: 12 },
  statCard: {
    flex: 1,
    height: 72,
    marginHorizontal: 3,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { color: "#230A43", fontSize: 18, fontWeight: "900" },
  statLabel: { color: "#665F73", fontSize: 11, fontWeight: "700", marginTop: 4 },
  notice: {
    minHeight: 90,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  noticeText: { color: "#4C4458", fontSize: 14, lineHeight: 21, textAlign: "center" },
  messageBox: {
    minHeight: 44,
    marginTop: 12,
    borderRadius: 10,
    backgroundColor: "#FFF7DA",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  messageText: { color: "#230A43", fontSize: 13, fontWeight: "700" },
  orderCard: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    padding: 14,
  },
  orderId: { color: "#230A43", fontSize: 15, fontWeight: "900" },
  orderText: { color: "#665F73", fontSize: 13, marginTop: 5 },
  actionRow: { flexDirection: "row", marginTop: 12 },
  actionButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  startButton: { backgroundColor: "#230A43", marginRight: 5 },
  completeButton: { backgroundColor: "#E5B84B", marginLeft: 5 },
  actionText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  completeText: { color: "#230A43", fontSize: 13, fontWeight: "800" },
  emptyText: { color: "#665F73", marginTop: 18, textAlign: "center" },
});
