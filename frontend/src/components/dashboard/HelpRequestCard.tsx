import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";
import type { HelpRequest } from "../../types/dashboard";

interface Props {
  request: HelpRequest;
}

const STATUS_COLORS = {
  Pending: COLORS.orange,
  Accepted: COLORS.cyan,
  Completed: COLORS.green,
};

export default function HelpRequestCard({ request }: Props) {
  const statusColor = STATUS_COLORS[request.status];

  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <Ionicons
          name="help-buoy-outline"
          size={21}
          color={COLORS.cyan}
        />
      </View>

      <View style={styles.details}>
        <Text style={styles.title}>
          {request.title}
        </Text>

        <Text style={styles.description}>
          {request.description}
        </Text>

        <Text style={styles.time}>
          {request.time}
        </Text>
      </View>

      <View
        style={[
          styles.status,
          { backgroundColor: `${statusColor}18` },
        ]}
      >
        <Text
          style={[
            styles.statusText,
            { color: statusColor },
          ]}
        >
          {request.status}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: "center",
    alignItems: "center",
  },
  details: {
    flex: 1,
    marginLeft: 11,
  },
  title: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  time: {
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 5,
  },
  status: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 9,
    fontWeight: "800",
  },
});
