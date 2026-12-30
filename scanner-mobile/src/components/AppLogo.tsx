import React from "react";
import { Image, ImageStyle, StyleProp, StyleSheet, View } from "react-native";

const APP_LOGO_SOURCE = require("../../assets/brand/ddd-logo-circle.png");

interface AppLogoProps {
  size: number;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}

export function AppLogo({
  size,
  style,
  accessibilityLabel = "3D Digital Dental Designers",
}: AppLogoProps) {
  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Image
        source={APP_LOGO_SOURCE}
        style={[styles.image, { width: size, height: size }, style]}
        resizeMode="cover"
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
  },
  image: {
    overflow: "hidden",
  },
});
