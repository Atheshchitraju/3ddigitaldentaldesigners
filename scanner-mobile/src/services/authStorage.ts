import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "ddd_customer_token";

export const authStorage = {
  async saveToken(token: string) {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(
        TOKEN_KEY,
        token
      );
      return;
    }

    await SecureStore.setItemAsync(
      TOKEN_KEY,
      token
    );
  },

  async getToken() {
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(
        TOKEN_KEY
      );
    }

    return SecureStore.getItemAsync(
      TOKEN_KEY
    );
  },

  async removeToken() {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(
        TOKEN_KEY
      );
      return;
    }

    await SecureStore.deleteItemAsync(
      TOKEN_KEY
    );
  },

  async isAuthenticated() {
    const token =
      await this.getToken();

    return !!token;
  },

  async clearSession() {
    await this.removeToken();
  },
};