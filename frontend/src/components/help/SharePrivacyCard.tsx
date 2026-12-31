import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS as C } from "@/constants/colors";
import type { HelpShareOptions } from "@/services/helpSharing";

type ShareKey = keyof HelpShareOptions;
type Props = {
  value: HelpShareOptions;
  onChange: (value: HelpShareOptions) => void;
  compact?: boolean;
  savedRecord?: boolean;
  unavailableKeys?: ShareKey[];
  disabled?: boolean;
  disabledMessage?: string;
};

const OPTIONS: { key: ShareKey; title: string; description: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "includePreciseLocation", title: "Exact GPS coordinates and map link", description: "Shares your precise latitude, longitude and a clickable map URL.", icon: "navigate-outline" },
  { key: "includeLandmark", title: "Landmark or road name", description: "Shares the landmark you entered in this request.", icon: "location-outline" },
  { key: "includeDescription", title: "Situation description and details", description: "Shares your description and selected quick-detail flags.", icon: "document-text-outline" },
  { key: "includeVehicleDetails", title: "Vehicle model and type", description: "Shares the vehicle name, type and colour from your profile.", icon: "car-outline" },
  { key: "includeRegistration", title: "Vehicle registration number", description: "Shares your saved registration number.", icon: "card-outline" },
];

export default function SharePrivacyCard({ value, onChange, compact = false, savedRecord = false, unavailableKeys = [], disabled = false, disabledMessage }: Props) {
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.headingRow}>
        <View style={styles.headingIcon}><Ionicons name="shield-checkmark-outline" size={17} color={C.cyan} /></View>
        <View style={styles.headingCopy}>
          <Text style={styles.heading}>Sharing privacy controls</Text>
          <Text style={styles.headingSubtitle}>{disabled ? (disabledMessage || "The editing window has closed. These sharing preferences are now read-only.") : savedRecord ? "These choices apply only to the message you prepare now. They do not change the saved request." : "Everything starts off. Turn on only the details you want to include when you manually share this request."}</Text>
        </View>
        {disabled ? <View style={styles.lockedBadge}><Ionicons name="lock-closed" size={10} color={C.textSecondary} /><Text style={styles.lockedBadgeText}>LOCKED</Text></View> : null}
      </View>
      {OPTIONS.map((option, index) => {
        const unavailable = unavailableKeys.includes(option.key);
        const enabled = !unavailable && value[option.key];
        const locked = disabled || unavailable;
        return (
          <Pressable key={option.key} disabled={locked} accessibilityRole="button" accessibilityLabel={option.title}
            accessibilityHint={disabled ? "The editing window has closed. These preferences are read-only." : unavailable ? "Unavailable because this request has no GPS coordinates." : option.description}
            accessibilityState={{ checked: enabled, disabled: locked }}
            onPress={() => onChange({ ...value, [option.key]: !value[option.key] })}
            style={({ pressed }) => [styles.optionRow, index === 0 && styles.firstOption, unavailable && styles.optionUnavailable, disabled && styles.optionLocked, pressed && styles.pressed]}>
            <View style={styles.optionIcon}><Ionicons name={option.icon} size={17} color={enabled ? C.cyan : C.textSecondary} /></View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>{option.title}</Text>
              {!compact ? <Text style={styles.optionDescription}>{unavailable ? "Not available because this request has no GPS coordinates." : option.description}</Text> : null}
            </View>
            <View style={[styles.switchTrack, enabled && styles.switchTrackOn]}><View style={[styles.switchThumb, enabled && styles.switchThumbOn]} /></View>
          </Pressable>
        );
      })}
      <View style={styles.footer}><Ionicons name="lock-closed-outline" size={14} color={C.textSecondary} /><Text style={styles.footerText}>{disabled ? "Your current selections are read-only. You can still share this request using the choices shown above." : "Nothing is sent automatically. You choose the recipient in your phone&apos;s share sheet."}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 13, marginTop: 14 },
  cardCompact: { padding: 11, marginTop: 0 },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 6 },
  headingIcon: { width: 33, height: 33, borderRadius: 10, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  headingCopy: { flex: 1, gap: 3 },
  heading: { color: C.white, fontSize: 12, fontWeight: "900" },
  headingSubtitle: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  lockedBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: C.surfaceLight },
  lockedBadgeText: { color: C.textSecondary, fontSize: 8, fontWeight: "900", letterSpacing: 0.4 },
  optionRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 9, borderTopWidth: 1, borderTopColor: C.border, paddingVertical: 9 },
  firstOption: { borderTopWidth: 0 },
  optionUnavailable: { opacity: 0.58 },
  optionLocked: { opacity: 0.48 },
  optionIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { color: C.white, fontSize: 10, fontWeight: "800" },
  optionDescription: { color: C.textSecondary, fontSize: 9, lineHeight: 13 },
  switchTrack: { width: 36, height: 21, borderRadius: 11, backgroundColor: "#34445D", justifyContent: "center", paddingHorizontal: 3 },
  switchTrackOn: { backgroundColor: "#0E7184" },
  switchThumb: { width: 15, height: 15, borderRadius: 8, backgroundColor: "#D5DFEA" },
  switchThumbOn: { alignSelf: "flex-end", backgroundColor: C.cyan },
  footer: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 7 },
  footerText: { flex: 1, color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  pressed: { opacity: 0.76 },
});
