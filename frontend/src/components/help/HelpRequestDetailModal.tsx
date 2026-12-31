import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { COLORS as C } from "@/constants/colors";
import SharePrivacyCard from "@/components/help/SharePrivacyCard";
import HelpAttachmentPanel from "@/components/help/HelpAttachmentPanel";
import { buildHelpShareMessage, type HelpShareOptions } from "@/services/helpSharing";
import type { StoredProfile } from "@/types/profile";
import type { HelpCategoryId } from "@/types/help";

type HelpHistoryItem = {
  id: number;
  reference_id: string;
  title: string;
  category_code: HelpCategoryId;
  description: string;
  created: string;
  latitude: number | null;
  longitude: number | null;
  editable_until: string;
  edit_seconds_remaining: number;
  can_edit: boolean;
  attachment_count: number;
};

type Props = {
  request: HelpHistoryItem | null;
  onClose: () => void;
  onEdit: (request: HelpHistoryItem) => void;
  sosMessage?: string;
  shareOptions: HelpShareOptions;
  onShareOptionsChange: (value: HelpShareOptions) => void;
  profile?: StoredProfile | null;
  onAttachmentCountChange?: (count: number) => void;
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
  return <View style={styles.detailRow}><Text style={styles.detailLabel}>{label}</Text><Text selectable style={styles.detailValue}>{value}</Text></View>;
}

export default function HelpRequestDetailModal({ request, onClose, onEdit, sosMessage, shareOptions, onShareOptionsChange, profile, onAttachmentCountChange }: Props) {
  const [now, setNow] = useState(0);
  const [copiedReference, setCopiedReference] = useState("");
  const [actionError, setActionError] = useState("");

  const requestId = request?.id;
  useEffect(() => {
    if (requestId === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [requestId]);

  if (!request) return null;
  const copied = copiedReference === request.reference_id;

  const lines = (request.description ?? "").split(/\r?\n/);
  const landmarkLine = lines.find(line => /^landmark\s*·/i.test(line.trim()));
  const flagsLine = lines.find(line => /^situation details\s*·/i.test(line.trim()));
  const landmark = landmarkLine?.replace(/^\s*landmark\s*·\s*/i, "").trim();
  const flags = flagsLine?.replace(/^\s*situation details\s*·\s*/i, "").trim();
  const description = lines.filter(line => !/^\s*(landmark|situation details)\s*·/i.test(line.trim())).join("\n").trim();
  const timestamp = formatDate(request.created);
  const latitude = typeof request.latitude === "number" && Number.isFinite(request.latitude)
    ? request.latitude
    : null;
  const longitude = typeof request.longitude === "number" && Number.isFinite(request.longitude)
    ? request.longitude
    : null;
  const hasCoordinates = latitude !== null && longitude !== null;
  const editSeconds = now > 0 ? Math.max(0, Math.ceil((new Date(request.editable_until).getTime() - now) / 1000)) : request.edit_seconds_remaining;
  const canEdit = request.can_edit && editSeconds > 0;

  const copyReference = async () => {
    setActionError("");
    try {
      const copied = await Clipboard.setStringAsync(request.reference_id, { android: { isSensitive: true } });
      if (!copied) throw new Error("Clipboard unavailable");
      setCopiedReference(request.reference_id);
    } catch {
      setActionError("Could not copy the reference ID on this device.");
    }
  };

  const openMap = async () => {
    if (latitude === null || longitude === null) return;
    setActionError("");
    try {
      await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
    } catch {
      setActionError("Could not open a map on this device.");
    }
  };

  const shareDetails = async () => {
    setActionError("");
    const message = buildHelpShareMessage({
      sosMessage,
      referenceId: request.reference_id,
      category: request.title,
      description: request.description,
      landmark,
      latitude: shareOptions.includePreciseLocation && hasCoordinates ? latitude : null,
      longitude: shareOptions.includePreciseLocation && hasCoordinates ? longitude : null,
      savedAt: request.created,
      profile,
      options: shareOptions,
    });
    try {
      await Share.share({ message, title: "RoadNexus assistance details" });
    } catch {
      setActionError("The phone sharing panel could not be opened on this device.");
    }
  };

  const timerLabel = `${Math.floor(editSeconds / 60).toString().padStart(2, "0")}:${(editSeconds % 60).toString().padStart(2, "0")}`;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close request details" onPress={onClose} style={styles.backdrop} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerIcon}><Ionicons name="hand-left-outline" size={22} color={C.cyan} /></View>
            <View style={styles.headerCopy}><Text style={styles.eyebrow}>RAISED HELP REQUEST</Text><Text style={styles.title} numberOfLines={2}>{request.title}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={onClose} hitSlop={8} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}><Ionicons name="close" size={21} color={C.textSecondary} /></Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.savedBanner}>
              <View style={styles.savedIcon}><Ionicons name="checkmark-circle" size={19} color={C.cyan} /></View>
              <View style={styles.savedCopy}><Text style={styles.savedTitle}>Saved to your account</Text><Text style={styles.savedSubtitle}>This is a private request record.</Text></View>
              <View style={styles.savedBadge}><View style={styles.savedDot} /><Text style={styles.savedBadgeText}>ACCOUNT ONLY</Text></View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>REQUEST INFORMATION</Text>
              <View style={styles.referenceRow}>
                <View style={styles.referenceCopy}><Text style={styles.detailLabel}>Reference ID</Text><Text selectable style={styles.referenceValue}>{request.reference_id}</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel="Copy reference ID" onPress={() => void copyReference()} style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}><Ionicons name={copied ? "checkmark" : "copy-outline"} size={15} color={C.cyan} /><Text style={styles.copyText}>{copied ? "Copied" : "Copy"}</Text></Pressable>
              </View>
              <DetailRow label="Request date" value={timestamp.date} />
              <DetailRow label="Request time" value={timestamp.time} />
              <DetailRow label="Attachments" value={`${request.attachment_count} of 5`} />
            </View>
            {request.attachment_count > 0 ? <HelpAttachmentPanel requestId={request.id} onAttachmentCountChange={onAttachmentCountChange} /> : null}

            {description ? <View style={styles.section}><Text style={styles.sectionLabel}>SITUATION DESCRIPTION</Text><Text selectable style={styles.description}>{description}</Text></View> : null}
            {flags ? <View style={styles.section}><Text style={styles.sectionLabel}>SITUATION DETAILS</Text><Text selectable style={styles.description}>{flags}</Text></View> : null}
            {landmark ? <View style={styles.section}><Text style={styles.sectionLabel}>LANDMARK OR ROAD</Text><View style={styles.locationValue}><Ionicons name="location-outline" size={18} color={C.cyan} /><Text selectable style={styles.locationText}>{landmark}</Text></View></View> : null}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{hasCoordinates ? "GPS COORDINATES" : "LOCATION REFERENCE"}</Text>
              {hasCoordinates ? <View style={styles.coordinatesCard}><View style={styles.coordinateRow}><Text style={styles.coordinateLabel}>Latitude</Text><Text selectable style={styles.coordinateValue}>{latitude.toFixed(6)}</Text></View><View style={styles.coordinateDivider} /><View style={styles.coordinateRow}><Text style={styles.coordinateLabel}>Longitude</Text><Text selectable style={styles.coordinateValue}>{longitude.toFixed(6)}</Text></View></View> : <Text style={styles.mutedText}>No GPS coordinates were saved. Use the landmark above as the location reference.</Text>}
            </View>

            {canEdit ? (
              <View style={styles.editWindowCard}>
                <View style={styles.editWindowCopy}><Text style={styles.editWindowTitle}>Editing window is open</Text><Text style={styles.editWindowSubtitle}>You can update this request for {timerLabel} more.</Text></View>
                <Pressable accessibilityRole="button" onPress={() => onEdit(request)} style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}><Ionicons name="create-outline" size={16} color={C.white} /><Text style={styles.editButtonText}>Edit request</Text></Pressable>
              </View>
            ) : (
              <View style={styles.lockedCard}><Ionicons name="lock-closed-outline" size={17} color={C.textSecondary} /><Text style={styles.lockedText}>The five-minute editing window has closed. This request can no longer be modified.</Text></View>
            )}

            <SharePrivacyCard
              value={shareOptions}
              onChange={onShareOptionsChange}
              compact
              savedRecord
              unavailableKeys={hasCoordinates ? [] : ["includePreciseLocation"]}
              disabled={!canEdit}
              disabledMessage="The five-minute editing window has closed. Sharing preferences are now locked for this request."
            />
            <View style={styles.actionRow}>
              {hasCoordinates ? <Pressable accessibilityRole="button" onPress={() => void openMap()} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}><Ionicons name="map-outline" size={17} color={C.cyan} /><Text style={styles.actionButtonText}>Open location</Text></Pressable> : null}
              <Pressable accessibilityRole="button" onPress={() => void shareDetails()} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}><Ionicons name="share-social-outline" size={17} color={C.cyan} /><Text style={styles.actionButtonText}>Share details</Text></Pressable>
            </View>
            {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}
            <View style={styles.notice}><Ionicons name="information-circle-outline" size={19} color={C.orange} /><Text style={styles.noticeText}>This is an account record only. It does not mean a responder has received, accepted or been dispatched for this request.</Text></View>
          </ScrollView>

          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.closeAction, pressed && styles.pressed]}><Text style={styles.closeActionText}>Close details</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(2, 8, 20, 0.62)" },
  backdrop: StyleSheet.absoluteFill,
  sheet: { height: "91%", maxHeight: "91%", backgroundColor: C.background, borderTopLeftRadius: 25, borderTopRightRadius: 25, borderWidth: 1, borderColor: C.border, paddingHorizontal: 18, paddingTop: 11, paddingBottom: 12 },
  handle: { width: 42, height: 4, borderRadius: 3, backgroundColor: "#53647B", alignSelf: "center", marginBottom: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 14 },
  headerIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  title: { color: C.white, fontSize: 17, fontWeight: "900" },
  closeButton: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: 24, gap: 12 },
  savedBanner: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "#103447", borderColor: "#1B5367", borderWidth: 1, borderRadius: 14, padding: 11 },
  savedIcon: { width: 33, height: 33, borderRadius: 10, backgroundColor: "#164257", alignItems: "center", justifyContent: "center" },
  savedCopy: { flex: 1, gap: 3 },
  savedTitle: { color: C.white, fontSize: 12, fontWeight: "800" },
  savedSubtitle: { color: "#A9C8D8", fontSize: 9 },
  savedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: "#164257" },
  savedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan },
  savedBadgeText: { color: C.cyan, fontSize: 8, fontWeight: "900" },
  section: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, padding: 13, gap: 9 },
  sectionLabel: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  referenceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  referenceCopy: { flex: 1, gap: 3 },
  referenceValue: { color: C.white, fontSize: 13, fontWeight: "900", letterSpacing: 0.3 },
  copyButton: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1, borderColor: "#1B5367", backgroundColor: "#0E2C40", borderRadius: 9, paddingHorizontal: 10 },
  copyText: { color: C.cyan, fontSize: 10, fontWeight: "800" },
  detailRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  detailLabel: { color: C.textSecondary, fontSize: 10, fontWeight: "600" },
  detailValue: { color: C.white, fontSize: 10, fontWeight: "700", textAlign: "right", flex: 1 },
  description: { color: C.white, fontSize: 12, lineHeight: 19 },
  locationValue: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  locationText: { color: C.white, fontSize: 12, lineHeight: 18, flex: 1 },
  coordinatesCard: { backgroundColor: C.background, borderRadius: 11, padding: 11, gap: 9 },
  coordinateRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  coordinateLabel: { color: C.textSecondary, fontSize: 10 },
  coordinateValue: { color: C.white, fontSize: 11, fontWeight: "700" },
  coordinateDivider: { height: 1, backgroundColor: C.border },
  mutedText: { color: C.textSecondary, fontSize: 11, lineHeight: 17 },
  editWindowCard: { borderWidth: 1, borderColor: "#1C624C", backgroundColor: "#10382E", borderRadius: 14, padding: 12, gap: 10 },
  editWindowCopy: { gap: 3 },
  editWindowTitle: { color: C.white, fontSize: 12, fontWeight: "900" },
  editWindowSubtitle: { color: "#B8DCCB", fontSize: 10, lineHeight: 15 },
  editButton: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "#167451", borderRadius: 10 },
  editButtonText: { color: C.white, fontSize: 11, fontWeight: "900" },
  lockedCard: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: 12, backgroundColor: C.surfaceLight },
  lockedText: { color: C.textSecondary, fontSize: 10, lineHeight: 15, flex: 1 },
  actionRow: { flexDirection: "row", gap: 9 },
  actionButton: { minHeight: 43, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 12, borderWidth: 1, borderColor: "#1B5367", backgroundColor: "#0E2C40", paddingHorizontal: 9 },
  actionButtonText: { color: C.cyan, fontSize: 10, fontWeight: "800" },
  actionError: { color: "#FCA5A5", fontSize: 10, lineHeight: 15 },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: "#382D1B", borderRadius: 13, padding: 12 },
  noticeText: { color: "#F2D59A", fontSize: 10, lineHeight: 16, flex: 1 },
  closeAction: { minHeight: 48, borderRadius: 13, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginTop: 10 },
  closeActionText: { color: C.white, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.78 },
});
