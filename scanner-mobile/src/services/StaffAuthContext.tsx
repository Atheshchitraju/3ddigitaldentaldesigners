import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { InteractionManager } from "react-native";
import {
  StaffProfile,
  StaffType,
  staffAuthStorage,
} from "./staffAuthStorage";
import { registerPushToken, unregisterPushToken } from "./notifications";

type StaffAuthStatus = "loading" | "authenticated" | "unauthenticated";

interface StaffAuthValue {
  status: StaffAuthStatus;
  staffType: StaffType | null;
  token: string | null;
  profile: StaffProfile | null;
  signIn: (
    staffType: StaffType,
    token: string,
    profile: StaffProfile | null,
  ) => Promise<void>;
  signOut: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthValue | null>(null);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<StaffAuthStatus>("loading");
  const [staffType, setStaffType] = useState<StaffType | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const profileId = profile?.id;

  useEffect(() => {
    if (status !== "authenticated" || !staffType) return;

    const task = InteractionManager.runAfterInteractions(() => {
      void staffAuthStorage
        .getToken()
        .then((savedToken) => {
          if (savedToken) {
            return registerPushToken(
              staffType === "admin" ? "admin" : "agent",
              savedToken,
              profileId,
            );
          }
        })
        .catch((error) => {
          console.warn("Deferred staff push token registration skipped:", error);
        });
    });

    return () => task.cancel();
  }, [profileId, staffType, status]);

  useEffect(() => {
    let mounted = true;

    const restore = async () => {
      try {
        const [savedType, savedToken, savedProfile] = await Promise.all([
          staffAuthStorage.getStaffType(),
          staffAuthStorage.getToken(),
          staffAuthStorage.getProfile(),
        ]);

        if (mounted) {
          if (savedType && savedToken) {
            setStaffType(savedType);
            setToken(savedToken);
            setProfile(savedProfile);
            setStatus("authenticated");
          } else {
            setStaffType(null);
            setToken(null);
            setProfile(null);
            setStatus("unauthenticated");
          }
        }
      } catch (error) {
        console.error("Unable to restore staff session:", error);
        if (mounted) {
          await staffAuthStorage.clearSession();
          setStaffType(null);
          setToken(null);
          setProfile(null);
          setStatus("unauthenticated");
        }
      }
    };

    void restore();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<StaffAuthValue>(
    () => ({
      status,
      staffType,
      token,
      profile,
      signIn: async (nextType, nextToken, nextProfile) => {
        await staffAuthStorage.saveSession(nextType, nextToken, nextProfile);
        setStaffType(nextType);
        setToken(nextToken);
        setProfile(nextProfile);
        setStatus("authenticated");
      },
      signOut: async () => {
        const savedToken = token;
        if (savedToken) {
          void unregisterPushToken(
            staffType === "admin" ? "admin" : "agent",
            savedToken,
            profile?.id,
          );
        }
        await staffAuthStorage.clearSession();
        setStaffType(null);
        setToken(null);
        setProfile(null);
        setStatus("unauthenticated");
      },
    }),
    [status, staffType, token, profile],
  );

  return (
    <StaffAuthContext.Provider value={value}>
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth() {
  const context = useContext(StaffAuthContext);
  if (!context) {
    throw new Error("useStaffAuth must be used within StaffAuthProvider");
  }
  return context;
}
