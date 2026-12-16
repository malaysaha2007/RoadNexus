import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";
import { OverviewItem } from "../../types/dashboard";

interface Props {
  item: OverviewItem;
}

export default function OverviewCard({ item }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: `${item.color}18` },
          ]}
        >
          <Ionicons
            name={item.icon}
            size={21}
            color={item.color}
          />
        </View>

        <View style={styles.indicator}>
          <View
            style={[
              styles.dot,
              { backgroundColor: item.color },
            ]}
          />
        </View>
      </View>

      <Text style={styles.value}>{item.value}</Text>

      <Text style={styles.title}>{item.title}</Text>

      <Text style={styles.subtitle}>
        {item.subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconContainer: {
    width: 39,
    height: 39,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  indicator: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: COLORS.surfaceLight,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 5,
  },
  value: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 14,
  },
  title: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 5,
    lineHeight: 14,
  },
});
