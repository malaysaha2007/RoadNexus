import { View, Text, StyleSheet } from "react-native";

import { COLORS } from "../../constants/colors";

interface Props {
  title: string;
  subtitle?: string;
  action?: string;
}

export default function DashboardSectionHeader({
  title,
  subtitle,
  action,
}: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <Text style={styles.title}>{title}</Text>

        {subtitle && (
          <Text style={styles.subtitle}>{subtitle}</Text>
        )}
      </View>

      {action && (
        <Text style={styles.action}>{action}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 5,
  },
  action: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "700",
  },
});
