import { themedStyles, useColors } from "@/services/appTheme";
import React from "react";
import {
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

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
  const COLORS = useColors();
  const styles = useStyles();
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
          false: COLORS.surfaceLight,
          true: COLORS.primary,
        }}
        thumbColor={value ? COLORS.text : COLORS.textSecondary}
        ios_backgroundColor={COLORS.surfaceLight}
      />
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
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
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  textContainer: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
}));
