import { router } from "expo-router";
import { Pressable, StatusBar, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function LocationPickerWeb() {
  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F9]" edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F7F7F9" />

      <View className="mx-auto flex-1 w-full max-w-md items-center justify-center px-5">
        <View className="w-full items-center rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <View className="h-14 w-14 items-center justify-center rounded-2xl border border-[#E5B84B] bg-[#1B0636]">
            <Text className="text-lg font-extrabold italic text-[#E5B84B]">
              3D
            </Text>
          </View>

          <View className="mt-4 flex-row items-center rounded-full bg-[#FFF7E2] px-3.5 py-1.5">
            <Ionicons name="phone-portrait-outline" size={14} color="#9A7314" />
            <Text className="ml-1.5 text-xs font-bold text-[#795B0A]">
              Mobile Map Picker
            </Text>
          </View>

          <Text className="mt-3 text-center text-xl font-extrabold tracking-tight text-slate-900">
            Location Picker
          </Text>

          <Text className="mt-2 text-center text-sm leading-6 text-slate-500">
            The interactive scanner location picker is available in the Android
            and iOS mobile app.
          </Text>

          <Pressable
            onPress={() => router.back()}
            className="mt-6 h-12 w-full flex-row items-center justify-center rounded-2xl bg-[#230A43] px-6 shadow-sm"
          >
            <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
            <Text className="ml-2 text-sm font-bold text-white">Go Back</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}