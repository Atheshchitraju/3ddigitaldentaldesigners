import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { InteractionManager } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiRequestError, authApi, UpdateUserPayload, User } from "./api";
import { authStorage } from "./authStorage";
import { registerPushToken, unregisterPushToken } from "./notifications";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  updateProfile: (payload: UpdateUserPayload) => Promise<User>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (status !== "authenticated" || !userId) return;

    const task = InteractionManager.runAfterInteractions(() => {
      void authStorage
        .getToken()
        .then((token) => {
          if (token) {
            return registerPushToken("customer", token, userId);
          }
        })
        .catch((error) => {
          console.warn("Deferred push token registration skipped:", error);
        });
    });

    return () => task.cancel();
  }, [status, userId]);

  useEffect(() => {
    let mounted = true;

    const restoreSession = async () => {
      try {
        const token = await authStorage.getToken();

        if (token) {
          const response = await authApi.getCurrentUser(token);
          if (response.success && response.user) {
            if (mounted) {
              setUser(response.user);
              setStatus("authenticated");
            }
            return;
          }
          await authStorage.removeToken();
        }

        if (mounted) {
          setUser(null);
          setStatus("unauthenticated");
        }
      } catch (error) {
        console.error("Unable to restore authenticated session:", error);
        if (
          error instanceof ApiRequestError &&
          [401, 403, 404].includes(error.status)
        ) {
          await authStorage.removeToken();
        }
        if (mounted) {
          setUser(null);
          setStatus("unauthenticated");
        }
      }
    };

    void restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signIn: async (token, nextUser) => {
        await authStorage.saveToken(token);
        setUser(nextUser);
        setStatus("authenticated");
      },
      signOut: async () => {
        const token = await authStorage.getToken();
        if (token) {
          void unregisterPushToken("customer", token);
        }
        setUser(null);
        setStatus("unauthenticated");
        await authStorage.clearSession();
        await Promise.all([
          AsyncStorage.removeItem("@digital_dental_designers_booking_ids"),
          AsyncStorage.removeItem("@ddd_profile_image"),
          AsyncStorage.removeItem("@ddd_profile_media"),
        ]);
      },
      refreshUser: async () => {
        const token = await authStorage.getToken();
        if (!token) return null;
        const response = await authApi.getCurrentUser(token);
        if (response.success && response.user) {
          setUser(response.user);
          return response.user;
        }
        return null;
      },
      updateProfile: async (payload) => {
        const token = await authStorage.getToken();
        if (!token) {
          throw new ApiRequestError("Please sign in again to update your profile.", 401);
        }
        const response = await authApi.updateCurrentUser(payload, token);
        if (!response.success || !response.user) {
          throw new Error(response.message || "Unable to update profile.");
        }
        setUser(response.user);
        return response.user;
      },
    }),
    [status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
