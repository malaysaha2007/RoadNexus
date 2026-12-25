import { themedStyles, useColors } from "@/services/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { HelpShareOptions } from "@/services/helpSharing";

type ShareKey = keyof HelpShareOptions;

type Props = {
  value: HelpShareOptions;
  onChange: (value: HelpShareOptions) => void;
  compact?: boolean;
};

const OPTIONS: { key: ShareKey; title: string; description: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  {
    key: "includePreciseLocation",
    title: "Exact GPS coordinates and map link",
    description: "Shares your precise latitude, longitude and a clickable map URL.",
    icon: "navigate-outline",
  },
  {
    key: "includeLandmark",
    title: "Landmark or road name",
    description: "Shares the landmark you entered in the request.",
    icon: "location-outline",
  },
  {
    key: "includeDescription",
    title: "Situation description and details",
    description: "Shares your description and selected quick-detail flags.",
    icon: "document-text-outline",
  },
  {
    key: "includeVehicleDetails",
    title: "Vehicle model and type",
    description: "Shares the vehicle name, type and colour from your profile.",
    icon: "car-outline",
  },
  {
    key: "includeRegistration",
    title: "Vehicle registration number",
    description: "Shares your saved registration number. Off by default.",
    icon: "card-outline",
  },
];

export default function SharePrivacyCard({ value, onChange, compact = false }: Props) {
  const C = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.headingRow}>
        <View style={styles.headingIcon}>
          <Ionicons name="shield-checkmark-outline" size={17} color={C.cyan} />
        </View>
        <View style={styles.headingCopy}>
          <Text style={styles.heading}>Sharing privacy controls</Text>
          <Text style={styles.headingSubtitle}>Choose what goes into the message before opening your share sheet.</Text>
        </View>
      </View>

      {OPTIONS.map((option, index) => {
        const enabled = value[option.key];
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityLabel={option.title}
            accessibilityHint={option.description}
            accessibilityState={{ checked: enabled }}
            onPress={() => onChange({ ...value, [option.key]: !enabled })}
            style={({ pressed }) => [styles.optionRow, index === 0 && styles.firstOption, pressed && styles.pressed]}
          >
            <View style={styles.optionIcon}>
              <Ionicons name={option.icon} size={17} color={enabled ? C.cyan : C.textSecondary} />
            </View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>{option.title}</Text>
              {!compact ? <Text style={styles.optionDescription}>{option.description}</Text> : null}
            </View>
            <View style={[styles.switchTrack, enabled && styles.switchTrackOn]}>
              <View style={[styles.switchThumb, enabled && styles.switchThumbOn]} />
            </View>
          </Pressable>
        );
      })}

      <View style={styles.footer}>
        <Ionicons name="lock-closed-outline" size={14} color={C.textSecondary} />
        <Text style={styles.footerText}>Nothing is sent automatically. You choose the recipient in your phone&apos;s share sheet.</Text>
      </View>
    </View>
  );
}

const useStyles = themedStyles(C => StyleSheet.create({
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 13, marginTop: 14 },
  cardCompact: { padding: 11, marginTop: 0 },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 6 },
  headingIcon: { width: 33, height: 33, borderRadius: 10, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  headingCopy: { flex: 1, gap: 3 },
  heading: { color: C.text, fontSize: 12, fontWeight: "900" },
  headingSubtitle: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  optionRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 9, borderTopWidth: 1, borderTopColor: C.border, paddingVertical: 9 },
  firstOption: { borderTopWidth: 0 },
  optionIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { color: C.text, fontSize: 10, fontWeight: "800" },
  optionDescription: { color: C.textSecondary, fontSize: 9, lineHeight: 13 },
  switchTrack: { width: 36, height: 21, borderRadius: 11, backgroundColor: C.surfaceLight, justifyContent: "center", paddingHorizontal: 3 },
  switchTrackOn: { backgroundColor: C.cyan },
  switchThumb: { width: 15, height: 15, borderRadius: 8, backgroundColor: C.text },
  switchThumbOn: { alignSelf: "flex-end", backgroundColor: C.cyan },
  footer: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 7 },
  footerText: { flex: 1, color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  pressed: { opacity: 0.76 },
}));
