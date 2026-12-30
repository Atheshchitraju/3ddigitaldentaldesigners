import express from "express";
import jwt from "jsonwebtoken";
import PushToken from "../models/PushToken";

const router = express.Router();

const getPushIdentity = (
  req: express.Request,
  body: Record<string, unknown>,
) => {
  const authorization = req.headers.authorization;
  const roleValue =
    typeof body.role === "string" ? body.role.toLowerCase() : "";

  if (authorization?.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(
        authorization.slice(7),
        process.env.JWT_SECRET as string,
      ) as {
        userId?: string;
        id?: string;
        role?: string;
      };

      if (decoded.userId) {
        return {
          userId: decoded.userId,
          role: "customer" as const,
        };
      }

      const staffRole = decoded.role?.toLowerCase();
      if (staffRole === "admin") {
        return { userId: "admin", role: "admin" as const };
      }
      if (staffRole === "employee" && decoded.id) {
        return { userId: String(decoded.id), role: "agent" as const };
      }
    } catch {
      return null;
    }
  }

  if (roleValue === "agent") {
    const explicitUserId =
      typeof body.userId === "string" ? body.userId.trim() : "";
    if (explicitUserId) {
      return { userId: explicitUserId, role: roleValue as "customer" | "admin" | "agent" };
    }
  }

  return null;
};

router.post("/register", async (req, res) => {
  try {
    const identity = getPushIdentity(req, req.body as Record<string, unknown>);
    const token =
      typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const platform =
      typeof req.body?.platform === "string" ? req.body.platform.trim() : "unknown";

    if (!identity || !token) {
      return res.status(400).json({ message: "Push token registration is invalid" });
    }

    await PushToken.findOneAndUpdate(
      { userId: identity.userId, role: identity.role, token },
      {
        $set: {
          userId: identity.userId,
          role: identity.role,
          token,
          platform,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Push registration error:", error);
    return res.status(500).json({ message: "Unable to register push token" });
  }
});

router.post("/unregister", async (req, res) => {
  try {
    const identity = getPushIdentity(req, req.body as Record<string, unknown>);
    const token =
      typeof req.body?.token === "string" ? req.body.token.trim() : "";

    if (!identity) {
      return res.status(400).json({ message: "Push token unregister is invalid" });
    }

    if (token) {
      await PushToken.deleteOne({
        userId: identity.userId,
        role: identity.role,
        token,
      });
    } else {
      await PushToken.deleteMany({
        userId: identity.userId,
        role: identity.role,
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Push unregister error:", error);
    return res.status(500).json({ message: "Unable to unregister push token" });
  }
});

export default router;
