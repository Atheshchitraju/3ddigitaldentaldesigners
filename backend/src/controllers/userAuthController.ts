import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

import User from "../models/User";
import { sendUserPasswordResetEmail } from "../utils/sendEmail";

const createToken = (user: any) => {
  return jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      accountType: user.accountType,
    },
    process.env.JWT_SECRET as string,
    {
      expiresIn: "7d",
    },
  );
};

const serializeUser = (user: any) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  accountType: user.accountType,
  organizationName: user.organizationName || "",
  city: user.city || "",
  clinicAddress: user.clinicAddress || "",
  avatarUrl: user.avatarUrl || "",
  preferences: {
    language: user.preferences?.language || "en",
    pushEnabled: user.preferences?.pushEnabled ?? true,
    orderUpdates: user.preferences?.orderUpdates ?? true,
  },
  authProvider: user.authProvider,
  isEmailVerified: user.isEmailVerified,
});

export const registerUser = async (req: Request, res: Response) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      accountType,
      organizationName,
      city,
    } = req.body;

    if (!name || !email || !phone || !password || !accountType) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone, password and account type are required",
      });
    }

    if (!["Clinic", "Dental Lab"].includes(accountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      accountType,
      organizationName: organizationName?.trim() || "",
      city: city?.trim() || "",
      authProvider: "local",
      isEmailVerified: false,
    });

    const token = createToken(user);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: serializeUser(user),
    });
  } catch (error: any) {
    console.error("Register user error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
      error: "Internal server error",
    });
  }
};

export const loginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message:
          "This account uses Google sign-in. Please continue with Google.",
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = createToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: serializeUser(user),
    });
  } catch (error: any) {
    console.error("Login user error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
      error: "Internal server error",
    });
  }
};

export const getCurrentUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: serializeUser(user),
    });
  } catch (error: any) {
    console.error("Get current user error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const updateCurrentUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const {
      name,
      phone,
      organizationName,
      city,
      clinicAddress,
      avatarUrl,
      preferences,
    } = req.body;

    const updates: Record<string, any> = {};

    if (typeof name === "string" && name.trim()) {
      updates.name = name.trim();
    }
    if (typeof phone === "string" && phone.trim()) {
      updates.phone = phone.trim();
    }
    if (typeof organizationName === "string") {
      updates.organizationName = organizationName.trim();
    }
    if (typeof city === "string") {
      updates.city = city.trim();
    }
    if (typeof clinicAddress === "string") {
      updates.clinicAddress = clinicAddress.trim();
    }
    if (typeof avatarUrl === "string") {
      if (avatarUrl === "" || avatarUrl.startsWith("https://")) {
        updates.avatarUrl = avatarUrl.trim();
      } else {
        return res.status(400).json({
          success: false,
          message: "avatarUrl must be a valid https:// URL",
        });
      }
    }

    if (preferences && typeof preferences === "object") {
      if (typeof preferences.language === "string") {
        updates["preferences.language"] = preferences.language.trim();
      }
      if (typeof preferences.pushEnabled === "boolean") {
        updates["preferences.pushEnabled"] = preferences.pushEnabled;
      }
      if (typeof preferences.orderUpdates === "boolean") {
        updates["preferences.orderUpdates"] = preferences.orderUpdates;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided to update",
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: serializeUser(user),
    });
  } catch (error: any) {
    console.error("Update current user error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password +passwordResetToken +passwordResetExpires");

    if (!user) {
      return res.status(200).json({
        success: true,
        message:
          "If an account exists with this email, a password reset link has been sent.",
      });
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message:
          "This account uses Google sign-in and does not have a password.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const hashedResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.passwordResetToken = hashedResetToken;

    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);

    await user.save();

    await sendUserPasswordResetEmail(user.email, user.name, resetToken);

    return res.status(200).json({
      success: true,
      message:
        "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error: any) {
    console.error("Customer password reset email request failed.");

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: "Token and new password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: {
        $gt: new Date(),
      },
    }).select("+passwordResetToken +passwordResetExpires +password");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
      });
    }

    user.password = await bcrypt.hash(password, 12);

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.authProvider = "local";

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error: any) {
    console.error("Customer password reset failed.");

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};