import { themedStyles, useColors } from "@/services/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { Linking, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import SharePrivacyCard from "@/components/help/SharePrivacyCard";
import { buildHelpShareMessage, type HelpShareOptions } from "@/services/helpSharing";
import type { StoredProfile } from "@/types/profile";

type HelpHistoryItem = {
  id: number;
  title: string;
  description: string;
  created: string;
  latitude: number;
  longitude: number;
};

type Props = {
  request: HelpHistoryItem | null;
  onClose: () => void;
  sosMessage?: string;
  shareOptions: HelpShareOptions;
  onShareOptionsChange: (value: HelpShareOptions) => void;
  profile?: StoredProfile | null;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: "Date unavailable", time: "Time unavailable" };
  return {
    date: date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }),
    time: date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function HelpRequestDetailModal({ request, onClose, sosMessage, shareOptions, onShareOptionsChange, profile }: Props) {
  const C = useColors();
  const styles = useStyles();
  const [actionError, setActionError] = useState("");
  if (!request) return null;

  const lines = (request.description ?? "").split(/\r?\n/);
  const landmarkLine = lines.find(line => /^landmark\s*·/i.test(line.trim()));
  const flagsLine = lines.find(line => /^situation details\s*·/i.test(line.trim()));
  const landmark = landmarkLine?.replace(/^\s*landmark\s*·\s*/i, "").trim();
  const flags = flagsLine?.replace(/^\s*situation details\s*·\s*/i, "").trim();
  const description = lines
    .filter(line => !/^\s*(landmark|situation details)\s*·/i.test(line.trim()))
    .join("\n")
    .trim();
  const timestamp = formatDate(request.created);
  const hasCoordinates = Number.isFinite(request.latitude) && Number.isFinite(request.longitude);

  const openMap = async () => {
    if (!hasCoordinates) return;
    setActionError("");
    try {
      const url = `https://www.google.com/maps/search/?api=1&query=${request.latitude},${request.longitude}`;
      await Linking.openURL(url);
    } catch {
      setActionError("Could not open a map on this device.");
    }
  };

  const shareDetails = async () => {
    setActionError("");
    const message = buildHelpShareMessage({
      sosMessage,
      referenceId: request.id,
      category: request.title,
      description: request.description,
      landmark,
      latitude: hasCoordinates ? request.latitude : null,
      longitude: hasCoordinates ? request.longitude : null,
      savedAt: request.created,
      profile,
      options: shareOptions,
    });
    try {
      await Share.share({ message, title: "RoadNexus assistance details" });
    } catch {
      setActionError("The share sheet could not be opened on this device.");
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close request details" onPress={onClose} style={styles.backdrop} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Ionicons name="hand-left-outline" size={22} color={C.cyan} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>HELP REQUEST DETAILS</Text>
              <Text style={styles.title} numberOfLines={2}>{request.title}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={onClose} hitSlop={8} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <Ionicons name="close" size={21} color={C.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.savedBanner}>
              <View style={styles.savedIcon}><Ionicons name="checkmark-circle" size={19} color={C.cyan} /></View>
              <View style={styles.savedCopy}>
                <Text style={styles.savedTitle}>Saved to your account</Text>
                <Text style={styles.savedSubtitle}>Reference #{request.id}</Text>
              </View>
              <View style={styles.savedBadge}><View style={styles.savedDot} /><Text style={styles.savedBadgeText}>SAVED</Text></View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>REQUEST INFORMATION</Text>
              <DetailRow label="Reference ID" value={`#${request.id}`} />
              <DetailRow label="Request date" value={timestamp.date} />
              <DetailRow label="Request time" value={timestamp.time} />
            </View>

            {description ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>SITUATION DESCRIPTION</Text>
                <Text selectable style={styles.description}>{description}</Text>
              </View>
            ) : null}

            {flags ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>SITUATION DETAILS</Text>
                <Text selectable style={styles.description}>{flags}</Text>
              </View>
            ) : null}

            {landmark ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>LANDMARK OR ROAD</Text>
                <View style={styles.locationValue}>
                  <Ionicons name="location-outline" size={18} color={C.cyan} />
                  <Text selectable style={styles.locationText}>{landmark}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>GPS COORDINATES</Text>
              {hasCoordinates ? (
                <View style={styles.coordinatesCard}>
                  <View style={styles.coordinateRow}>
                    <Text style={styles.coordinateLabel}>Latitude</Text>
                    <Text selectable style={styles.coordinateValue}>{request.latitude.toFixed(6)}</Text>
                  </View>
                  <View style={styles.coordinateDivider} />
                  <View style={styles.coordinateRow}>
                    <Text style={styles.coordinateLabel}>Longitude</Text>
                    <Text selectable style={styles.coordinateValue}>{request.longitude.toFixed(6)}</Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.mutedText}>Coordinates were not included in this record.</Text>
              )}
            </View>

            <SharePrivacyCard value={shareOptions} onChange={onShareOptionsChange} compact />

            <View style={styles.actionRow}>
              {hasCoordinates ? (
                <Pressable accessibilityRole="button" onPress={() => void openMap()} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                  <Ionicons name="map-outline" size={17} color={C.cyan} />
                  <Text style={styles.actionButtonText}>Open location</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => void shareDetails()} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                <Ionicons name="share-social-outline" size={17} color={C.cyan} />
                <Text style={styles.actionButtonText}>Share details</Text>
              </Pressable>
            </View>
            {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}

            <View style={styles.notice}>
              <Ionicons name="information-circle-outline" size={19} color={C.orange} />
              <Text style={styles.noticeText}>
                This is an account record only. It does not mean a responder has received, accepted or been dispatched for this request.
              </Text>
            </View>
          </ScrollView>

          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.closeAction, pressed && styles.pressed]}>
            <Text style={styles.closeActionText}>Close details</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles(C => StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(2, 8, 20, 0.62)" },
  backdrop: StyleSheet.absoluteFill,
  sheet: { height: "86%", maxHeight: "86%", backgroundColor: C.background, borderTopLeftRadius: 25, borderTopRightRadius: 25, borderWidth: 1, borderColor: C.border, paddingHorizontal: 20, paddingTop: 11, paddingBottom: 12 },
  handle: { width: 42, height: 4, borderRadius: 3, backgroundColor: C.surfaceLight, alignSelf: "center", marginBottom: 18 },
  header: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 15 },
  headerIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  title: { color: C.text, fontSize: 17, fontWeight: "900" },
  closeButton: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: 26, gap: 13 },
  savedBanner: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.tint, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 12 },
  savedIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" },
  savedCopy: { flex: 1, gap: 3 },
  savedTitle: { color: C.text, fontSize: 12, fontWeight: "800" },
  savedSubtitle: { color: C.textSecondary, fontSize: 10 },
  savedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: C.tint },
  savedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan },
  savedBadgeText: { color: C.cyan, fontSize: 8, fontWeight: "900" },
  section: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, padding: 13, gap: 9 },
  sectionLabel: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  detailRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  detailLabel: { color: C.textSecondary, fontSize: 11, fontWeight: "600", flex: 0.9 },
  detailValue: { color: C.text, fontSize: 11, fontWeight: "700", flex: 1.4, textAlign: "right" },
  description: { color: C.text, fontSize: 12, lineHeight: 19 },
  locationValue: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  locationText: { color: C.text, fontSize: 12, lineHeight: 18, flex: 1 },
  coordinatesCard: { backgroundColor: C.background, borderRadius: 11, padding: 11, gap: 9 },
  coordinateRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  coordinateLabel: { color: C.textSecondary, fontSize: 10 },
  coordinateValue: { color: C.text, fontSize: 11, fontWeight: "700" },
  coordinateDivider: { height: 1, backgroundColor: C.border },
  mutedText: { color: C.textSecondary, fontSize: 11, lineHeight: 17 },
  actionRow: { flexDirection: "row", gap: 9 },
  actionButton: { minHeight: 43, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.tint, paddingHorizontal: 9 },
  actionButtonText: { color: C.cyan, fontSize: 10, fontWeight: "800" },
  actionError: { color: C.red, fontSize: 10, lineHeight: 15 },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: C.successSurface, borderRadius: 13, padding: 12 },
  noticeText: { color: C.text, fontSize: 10, lineHeight: 16, flex: 1 },
  closeAction: { minHeight: 48, borderRadius: 13, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginTop: 11 },
  closeActionText: { color: C.text, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.78 },
}));
