import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

interface ScannerLoaderProps {
  label?: string;
  size?: number;
  compact?: boolean;
  tintColor?: string;
  style?: ViewStyle;
}

const MOTORBIKE_ICON = require("../../assets/motorbike.png");

export function ScannerLoader({
  label = "Dispatching scanner...",
  size = 64,
  compact = false,
  tintColor = "#3A145C",
  style,
}: ScannerLoaderProps) {
  const translateX = useRef(new Animated.Value(compact ? -3 : -7)).current;
  const pulse = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    const glideRange = compact ? 3 : 7;

    const glide = Animated.loop(
      Animated.sequence([
        Animated.timing(translateX, {
          toValue: glideRange,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: -glideRange,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.03,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.96,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    glide.start();
    breathe.start();

    return () => {
      glide.stop();
      breathe.stop();
    };
  }, [compact, pulse, translateX]);

  if (compact) {
    return (
      <View style={[styles.compactBadge, style]}>
        <Animated.View style={{ transform: [{ translateX }, { scale: pulse }] }}>
          <Image
            source={MOTORBIKE_ICON}
            style={{ width: size, height: size, tintColor }}
            resizeMode="contain"
          />
        </Animated.View>
        {label ? <Text style={styles.compactLabel}>{label}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]}>
      <View
        style={[
          styles.badge,
          { width: size + 28, height: size + 18 },
        ]}
      >
        <Animated.View style={{ transform: [{ translateX }, { scale: pulse }] }}>
          <Image
            source={MOTORBIKE_ICON}
            style={{ width: size, height: size, tintColor }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  badge: {
    backgroundColor: "#F6F1FA",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E6DCF2",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#3A145C",
    textAlign: "center",
  },
  compactBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#F6F1FA",
    borderWidth: 1,
    borderColor: "#E6DCF2",
  },
  compactLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#3A145C",
  },
});