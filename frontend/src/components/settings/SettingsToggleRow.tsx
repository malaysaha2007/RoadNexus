import React from "react";
import {
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { COLORS } from "../../constants/colors";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  icon: IconName;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
};

export default function SettingsToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
}: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={19} color={COLORS.cyan} />
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{
          false: "#34445E",
          true: COLORS.primary,
        }}
        thumbColor={value ? COLORS.white : "#CBD5E1"}
        ios_backgroundColor="#34445E"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#172D4B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  textContainer: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
});
