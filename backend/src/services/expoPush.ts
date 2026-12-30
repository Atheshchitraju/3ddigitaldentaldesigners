import PushToken from "../models/PushToken";

export interface ExpoPushMessage {
  title: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
}

interface PushTokenDoc {
  token?: string;
  expoPushToken?: string;
}

interface ExpoPushTicket {
  status?: string;
  details?: {
    error?: string;
  };
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_BATCH_SIZE = 100;

function isExpoPushToken(token: string): boolean {
  return (
    token.startsWith("ExponentPushToken[") ||
    token.startsWith("ExpoPushToken[")
  );
}

export async function sendExpoPush(
  tokens: string[],
  message: ExpoPushMessage,
): Promise<void> {
  const uniqueTokens = [
    ...new Set(
      tokens
        .map((token) => token.trim())
        .filter((token) => token.length > 0 && isExpoPushToken(token)),
    ),
  ];
  if (!uniqueTokens.length) return;

  for (let i = 0; i < uniqueTokens.length; i += EXPO_BATCH_SIZE) {
    const batch = uniqueTokens.slice(i, i + EXPO_BATCH_SIZE);
    const payload = batch.map((to) => ({
      to,
      sound: "default",
      title: message.title,
      body: message.body,
      ...(message.channelId ? { channelId: message.channelId } : {}),
      data: message.data ?? {},
    }));

    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => null)) as
        | { data?: ExpoPushTicket[] }
        | null;
      const tickets = Array.isArray(body?.data) ? body.data : [];

      const deadTokens = tickets
        .map((ticket, index) =>
          ticket?.details?.error === "DeviceNotRegistered" ? batch[index] : null,
        )
        .filter((token): token is string => Boolean(token));

      if (deadTokens.length) {
        await PushToken.deleteMany({
          $or: [
            { token: { $in: deadTokens } },
            { expoPushToken: { $in: deadTokens } },
          ],
        }).catch(() => undefined);
      }
    } catch (error) {
      console.warn("Expo push delivery failed:", error);
    }
  }
}

export async function dispatchPushToFilter(
  filter: Record<string, unknown>,
  template: Omit<ExpoPushMessage, "data">,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    const docs = await PushToken.find(filter).lean<PushTokenDoc[]>();
    const tokens = docs
      .map((doc) => doc.token || doc.expoPushToken)
      .filter((token): token is string => Boolean(token && token.trim()));

    if (!tokens.length) return;
    await sendExpoPush(tokens, { ...template, data });
  } catch (error) {
    console.warn("Push dispatch skipped:", error);
  }
}

export function notifySafe(fn: () => Promise<void>): void {
  void fn().catch((error) => {
    console.warn("Background push error:", error);
  });
}