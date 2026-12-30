import PushToken from "../models/PushToken";
import { sendExpoPush, type ExpoPushMessage } from "./expoPush";

export const PUSH_TEMPLATES = {
  booking_placed: () => ({
    title: "Booking Confirmed",
    body: "Your scanner booking is confirmed.",
    channelId: "scanner-bookings",
  }),
  agent_assigned: () => ({
    title: "Agent Assigned",
    body: "A scanner agent has been assigned to your booking.",
    channelId: "scanner-dispatch",
  }),
  agent_on_the_way: () => ({
    title: "Agent On The Way",
    body: "The agent is on the way to your clinic.",
    channelId: "scanner-dispatch",
  }),
  agent_arriving: () => ({
    title: "Arriving Soon",
    body: "The agent will arrive in 5–10 minutes.",
    channelId: "scanner-dispatch",
  }),
  agent_reached: () => ({
    title: "Agent Reached",
    body: "The agent has arrived at your clinic.",
    channelId: "scanner-dispatch",
  }),
  scan_completed: () => ({
    title: "Scan Completed",
    body: "Your scan is complete.",
    channelId: "scanner-bookings",
  }),
  booking_cancelled: () => ({
    title: "Booking Cancelled",
    body: "Your scanner booking has been cancelled.",
    channelId: "scanner-bookings",
  }),
  order_received: () => ({
    title: "Order Received",
    body: "Your order has arrived at the lab.",
    channelId: "order-updates",
  }),
  order_dispatched: () => ({
    title: "Order Dispatched",
    body: "Your order has been dispatched.",
    channelId: "order-updates",
  }),
  order_delivered: () => ({
    title: "Order Delivered",
    body: "Your order has been delivered.",
    channelId: "order-updates",
  }),
  order_issue: () => ({
    title: "Order Delayed / Issue",
    body: "There is an issue with your order; our team will update you.",
    channelId: "order-updates",
  }),
  admin_new_booking: (clinicName: string, bookingTime: string) => ({
    title: "New Booking",
    body: `New booking from ${clinicName} at ${bookingTime}.`,
    channelId: "scanner-bookings",
  }),
  admin_new_order: (clinicName: string, product: string) => ({
    title: "New Order",
    body: `New order from ${clinicName} for ${product}.`,
    channelId: "order-updates",
  }),
  admin_agent_accepted: (bookingId: string) => ({
    title: "Booking Accepted",
    body: `Agent accepted booking ${bookingId}.`,
    channelId: "scanner-dispatch",
  }),
  admin_scan_done: (bookingId: string) => ({
    title: "Scan Update",
    body: `Agent reached or completed scan for ${bookingId}.`,
    channelId: "scanner-bookings",
  }),
  agent_assigned_job: (clinicName: string, bookingTime: string, city: string) => ({
    title: "New Booking Assigned",
    body: `${clinicName} · ${bookingTime} · ${city}`,
    channelId: "scanner-dispatch",
  }),
  agent_booking_cancelled: (bookingId: string) => ({
    title: "Booking Cancelled",
    body: `Booking ${bookingId} was cancelled.`,
    channelId: "scanner-bookings",
  }),
  agent_time_changed: (bookingId: string, bookingDate: string, bookingTime: string) => ({
    title: "Time Updated",
    body: `Booking ${bookingId} time changed to ${bookingDate} ${bookingTime}.`,
    channelId: "scanner-dispatch",
  }),
};

export async function dispatchPushToTokens(
  filter: Record<string, unknown>,
  template: Omit<ExpoPushMessage, "data">,
  data: Record<string, unknown>,
): Promise<void> {
  const records = await PushToken.find(filter).lean<{ token?: string }[]>();
  const tokens = records
    .map((doc) => doc.token)
    .filter((token): token is string => Boolean(token));

  await sendExpoPush(tokens, { ...template, data });
}