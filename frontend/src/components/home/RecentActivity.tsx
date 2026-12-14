
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function RecentActivity() {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}>
        <Ionicons
          name="time-outline"
          size={23}
          color={COLORS.cyan}
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>No recent activity</Text>
        <Text style={styles.description}>
          Your submitted road reports and emergency requests
          will appear here.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 15,
    marginBottom: 12,
  },
  iconBox: {
    height: 43,
    width: 43,
    borderRadius: 13,
    backgroundColor: "#142F49",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
});
