import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";
import { RoadEvent } from "../../types/dashboard";

interface Props {
  event: RoadEvent;
}

const SEVERITY_COLORS = {
  Critical: COLORS.red,
  Warning: COLORS.orange,
  Info: COLORS.cyan,
};

export default function RoadEventCard({ event }: Props) {
  const severityColor = SEVERITY_COLORS[event.severity];

  return (
    <View style={styles.card}>
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: `${severityColor}18` },
        ]}
      >
        <Ionicons
          name={event.icon}
          size={22}
          color={severityColor}
        />
      </View>

      <View style={styles.details}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {event.title}
          </Text>

          <View
            style={[
              styles.badge,
              { backgroundColor: `${severityColor}18` },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: severityColor },
              ]}
            >
              {event.severity}
            </Text>
          </View>
        </View>

        <Text style={styles.description}>
          {event.description}
        </Text>

        <View style={styles.metaRow}>
          <Ionicons
            name="location-outline"
            size={12}
            color={COLORS.cyan}
          />

          <Text style={styles.metaText}>
            {event.distance}
          </Text>

          <View style={styles.separator} />

          <Text style={styles.metaText}>
            {event.time}
          </Text>
        </View>
      </View>

      <Ionicons
        name="chevron-forward"
        size={17}
        color={COLORS.textSecondary}
      />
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
    borderRadius: 15,
    padding: 13,
    marginBottom: 10,
  },
  iconContainer: {
    width: 43,
    height: 43,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  title: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  badge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 8,
    fontWeight: "800",
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 5,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 9,
    gap: 5,
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 9,
  },
  separator: {
    width: 3,
    height: 3,
    borderRadius: 3,
    backgroundColor: COLORS.textSecondary,
    marginHorizontal: 3,
  },
});
