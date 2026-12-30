import {
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppLogo } from "./AppLogo";

type LabBrandProps = {
  title: string;
  subtitle: string;
  compact?: boolean;
};

type BrandLogoProps = {
  width: number;
  accessibilityLabel?: string;
};

export function BrandLogo({
  width,
  accessibilityLabel = "Digital Dental Designers logo",
}: BrandLogoProps) {
  return (
    <AppLogo
      size={width}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

export default function LabBrand({ title, subtitle, compact = false }: LabBrandProps) {
  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <BrandLogo
        width={compact ? 72 : 116}
        accessibilityLabel={title || "Digital Dental Designers"}
      />
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
  },
  containerCompact: {
    flexShrink: 0,
  },
  subtitle: {
    flex: 1,
    minWidth: 0,
    color: "#675B70",
    fontSize: 11,
    marginLeft: 10,
  },
});
