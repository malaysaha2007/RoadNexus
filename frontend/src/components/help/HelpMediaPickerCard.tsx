import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { COLORS as C } from "@/constants/colors";

export type HelpMediaAsset = ImagePicker.ImagePickerAsset;

type Props = {
  media: HelpMediaAsset[];
  onChange: (media: HelpMediaAsset[]) => void;
  maxItems?: number;
  existingCount?: number;
  skipped?: boolean;
  onSkip?: () => void;
};

const MAX_TOTAL_BYTES = 25 * 1024 * 1024;

export default function HelpMediaPickerCard({ media, onChange, maxItems = 5, existingCount = 0, skipped = false, onSkip }: Props) {
  const [busy, setBusy] = useState(false);
  const remaining = Math.max(0, maxItems - existingCount - media.length);
  const totalBytes = media.reduce((total, item) => total + (item.fileSize ?? 0), 0);

  async function pickMedia() {
    if (remaining <= 0) {
      Alert.alert("Attachment limit reached", "A help request can contain up to five photos or videos.");
      return;
    }
    setBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission required", "Allow photo library access to attach images or videos.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.8,
      });
      if (result.canceled) return;
      const incoming = result.assets.slice(0, remaining);
      const projected = totalBytes + incoming.reduce((sum, item) => sum + (item.fileSize ?? 0), 0);
      if (projected > MAX_TOTAL_BYTES) {
        Alert.alert("Attachment size limit", "Choose files that total 25 MB or less. You can remove an item and try again.");
        return;
      }
      onChange([...media, ...incoming]);
    } catch {
      Alert.alert("Media picker unavailable", "The gallery could not be opened. You can skip this optional step.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.introRow}>
        <View style={styles.iconBox}><Ionicons name="images-outline" size={20} color={C.cyan} /></View>
        <View style={styles.introCopy}>
          <Text style={styles.title}>Photos & videos</Text>
          <Text style={styles.subtitle}>Optional evidence · Up to five files · 25 MB total</Text>
        </View>
        <Text style={styles.count}>{existingCount + media.length}/{maxItems}</Text>
      </View>

      {existingCount > 0 ? <Text style={styles.existingNote}>{existingCount} attachment(s) already saved with this request.</Text> : null}
      {skipped && media.length === 0 ? <Text style={styles.skippedText}>No new attachments will be added.</Text> : null}
      {media.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewList}>
          {media.map((asset, index) => (
            <View key={`${asset.assetId ?? asset.uri}-${index}`} style={styles.preview}>
              {asset.type === "video" ? (
                <View style={styles.videoPreview}>
                  <Ionicons name="videocam" size={24} color={C.cyan} />
                  <Text style={styles.videoLabel}>VIDEO</Text>
                </View>
              ) : (
                <Image source={{ uri: asset.uri }} style={styles.thumbnail} />
              )}
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove attachment ${index + 1}`} onPress={() => onChange(media.filter((_, i) => i !== index))} style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                <Ionicons name="close" size={13} color={C.white} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <Pressable accessibilityRole="button" disabled={busy || remaining === 0} onPress={() => void pickMedia()} style={({ pressed }) => [styles.addButton, pressed && styles.pressed, (busy || remaining === 0) && styles.disabled]}>
        {busy ? <ActivityIndicator color={C.cyan} /> : <Ionicons name="add-circle-outline" size={19} color={C.cyan} />}
        <Text style={styles.addText}>{busy ? "Opening gallery…" : remaining === 0 ? "Attachment limit reached" : "Add photos or videos"}</Text>
      </Pressable>
      <View style={styles.skipRow}>
        <Text style={styles.footnote}>Optional · Avoid sharing sensitive images unless necessary.</Text>
        {onSkip ? <Pressable accessibilityRole="button" onPress={onSkip} style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}><Text style={styles.skipText}>Skip attachments</Text></Pressable> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 17, padding: 14, gap: 12 },
  introRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: { width: 41, height: 41, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  introCopy: { flex: 1, minWidth: 0, gap: 3 },
  title: { color: C.white, fontSize: 13, fontWeight: "900" },
  subtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  count: { color: C.cyan, fontSize: 11, fontWeight: "900" },
  previewList: { gap: 10, paddingVertical: 3, paddingRight: 4 },
  preview: { position: "relative" },
  thumbnail: { width: 78, height: 78, borderRadius: 12, backgroundColor: C.surfaceLight },
  videoPreview: { width: 78, height: 78, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center", gap: 4 },
  videoLabel: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  removeButton: { position: "absolute", right: -5, top: -5, width: 23, height: 23, borderRadius: 12, backgroundColor: C.red, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: C.surface },
  addButton: { minHeight: 46, borderWidth: 1, borderStyle: "dashed", borderColor: "#24647A", backgroundColor: "#0E2C40", borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  addText: { color: C.cyan, fontSize: 12, fontWeight: "800" },
  footnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, flex: 1 },
  existingNote: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  skippedText: { color: C.cyan, fontSize: 10, fontWeight: "700" },
  skipRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  skipButton: { paddingVertical: 7, paddingHorizontal: 9, borderRadius: 9, borderWidth: 1, borderColor: C.border },
  skipText: { color: C.cyan, fontSize: 9, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.78 },
});
