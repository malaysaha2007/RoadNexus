import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS } from "@/constants/colors";
import { ratings, type Severity } from "@/services/activity";

const SEVERITIES = Object.keys(ratings) as Severity[];
type Props = {selectedSeverity:Severity | null; setSelectedSeverity:(rating:Severity)=>void};

export default function SeverityPicker({selectedSeverity,setSelectedSeverity}:Props) {
  return (
    <View style={styles.severityCard}>
      <View style={styles.severityOptions}>
        {SEVERITIES.map((severity) => {
          const selected = selectedSeverity === severity;
          const color = ratings[severity];
          return (
            <Pressable
              key={severity}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                setSelectedSeverity(severity);
              }}
              style={({ pressed }) => [
                styles.severityOption,
                selected && { borderColor: color, backgroundColor: `${color}18` },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.severityDot, { backgroundColor: color }]} />
              <Text
                style={[
                  styles.severityText,
                  selected && { color, fontWeight: "700" },
                ]}
              >
                {severity}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.helperText}>
        Select Critical only when there is an immediate risk to road users.
      </Text>
    </View>

  );
}
const styles=StyleSheet.create({
  severityCard: {
    padding: 13,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 22,
  },
  severityOptions: {
    flexWrap: "wrap",
    flexDirection: "row",
    gap: 6,
  },
  severityOption: {
    flex: 1,
    minWidth: 84,
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceLight,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 3,
  },
  severityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  severityText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 11,
  },
  pressed:{opacity:0.78},
});
