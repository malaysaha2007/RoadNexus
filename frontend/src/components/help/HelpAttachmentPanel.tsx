import { Ionicons } from "@expo/vector-icons";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { COLORS as C } from "@/constants/colors";
import {
  getHelpAttachment,
  listHelpAttachments,
  removeHelpAttachment,
  type HelpAttachment,
  type HelpAttachmentContent,
} from "@/services/helpAttachments";

type Props = {
  requestId: number;
  editable?: boolean;
  removedIds?: string[];
  onRemovedIdsChange?: (ids: string[]) => void;
  onAttachmentCountChange?: (count: number) => void;
};

type AttachmentLoadState = {
  requestId: number;
  attachments: HelpAttachment[];
  loading: boolean;
  error: string;
};

type PreviewState = {
  requestId: number;
  content: HelpAttachmentContent;
};

function displayAttachmentName(filename: string, mediaType: HelpAttachment["media_type"], index: number) {
  const trimmed = filename?.trim() || "";
  const stem = trimmed.replace(/\.[^.]+$/, "");
  const isGeneratedName =
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(stem) ||
    /^[a-f0-9]{24,}$/i.test(stem) ||
    /^roadnexus-help(?:[-_][a-f0-9-]{8,})?$/i.test(stem);

  if (trimmed && !isGeneratedName) return trimmed;
  const label = mediaType === "video" ? "Video" : mediaType === "image" ? "Photo" : "Attachment";
  const extension = trimmed.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? "";
  return `${label} ${index + 1}${extension}`;
}

function formatSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function safeFilename(value: string) {
  const cleaned = value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
  return cleaned.slice(0, 100) || "roadnexus-attachment";
}

function getBase64(dataUri: string) {
  const separator = dataUri.indexOf(",");
  if (!dataUri.startsWith("data:") || separator < 0) {
    throw new Error("The attachment content could not be prepared for saving.");
  }
  const metadata = dataUri.slice(0, separator);
  if (!metadata.toLowerCase().includes(";base64")) {
    throw new Error("The attachment was returned in an unsupported format.");
  }
  return dataUri.slice(separator + 1);
}

async function writeAttachmentToCache(requestId: number, content: HelpAttachmentContent) {
  const filename = safeFilename(content.filename);
  const file = new File(Paths.cache, `roadnexus-help-${requestId}-${content.id}-${filename}`);
  file.create({ intermediates: true, overwrite: true });
  await file.write(getBase64(content.data_uri), { encoding: "base64" });
  return file;
}

async function downloadInBrowser(content: HelpAttachmentContent) {
  const response = await fetch(content.data_uri);
  if (!response.ok) throw new Error("The attachment could not be prepared for download.");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeFilename(content.filename);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function HelpAttachmentPanel({
  requestId,
  editable = false,
  removedIds = [],
  onRemovedIdsChange,
  onAttachmentCountChange,
}: Props) {
  const [attachmentState, setAttachmentState] = useState<AttachmentLoadState>({
    requestId,
    attachments: [],
    loading: true,
    error: "",
  });
  const [reloadCounter, setReloadCounter] = useState(0);
  const [loadingId, setLoadingId] = useState("");
  const [savingId, setSavingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);
  const [actionError, setActionError] = useState("");

  const load = useCallback(() => {
    setAttachmentState(current => current.requestId === requestId
      ? { ...current, loading: true, error: "" }
      : { requestId, attachments: [], loading: true, error: "" });
    setReloadCounter(current => current + 1);
  }, [requestId]);

  useEffect(() => {
    let active = true;

    void listHelpAttachments(requestId).then(
      result => {
        if (active) {
          setAttachmentState({ requestId, attachments: result, loading: false, error: "" });
        }
      },
      cause => {
        if (active) {
          setAttachmentState({
            requestId,
            attachments: [],
            loading: false,
            error: cause instanceof Error ? cause.message : "Could not load saved attachments.",
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [requestId, reloadCounter]);

  // Key the displayed state by requestId so switching requests never flashes
  // the previous request's files or full-screen preview.
  const currentState: AttachmentLoadState = attachmentState.requestId === requestId
    ? attachmentState
    : { requestId, attachments: [], loading: true, error: "" };
  const { attachments, loading, error } = currentState;
  const preview = previewState?.requestId === requestId ? previewState.content : null;

  const removed = useMemo(() => new Set(removedIds), [removedIds]);
  const visibleAttachments = attachments.filter(item => !removed.has(item.id));

  const openAttachment = async (item: HelpAttachment, displayName: string) => {
    setLoadingId(item.id);
    setActionError("");
    try {
      const content = await getHelpAttachment(requestId, item.id);
      setPreviewState({ requestId, content: { ...content, filename: displayName } });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not open this attachment.");
    } finally {
      setLoadingId("");
    }
  };

  const saveAttachment = async (content: HelpAttachmentContent) => {
    setSavingId(content.id);
    setActionError("");
    try {
      if (Platform.OS === "web") {
        await downloadInBrowser(content);
      } else {
        const file = await writeAttachmentToCache(requestId, content);
        if (!(await Sharing.isAvailableAsync())) {
          if (await file.canPreview({ mimeType: content.content_type })) {
            await file.preview({ title: content.filename, mimeType: content.content_type });
          } else {
            throw new Error("File sharing is unavailable on this device.");
          }
        } else {
          await Sharing.shareAsync(file.uri, {
            mimeType: content.content_type,
            dialogTitle: `Save or share ${content.filename}`,
          });
        }
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not save this attachment.");
    } finally {
      setSavingId("");
    }
  };

  const saveAttachmentItem = async (item: HelpAttachment, displayName: string) => {
    setSavingId(item.id);
    setActionError("");
    try {
      const fetched = await getHelpAttachment(requestId, item.id);
      const content = { ...fetched, filename: displayName };
      if (Platform.OS === "web") {
        await downloadInBrowser(content);
      } else {
        const file = await writeAttachmentToCache(requestId, content);
        if (!(await Sharing.isAvailableAsync())) {
          if (await file.canPreview({ mimeType: content.content_type })) {
            await file.preview({ title: content.filename, mimeType: content.content_type });
          } else {
            throw new Error("File sharing is unavailable on this device.");
          }
        } else {
          await Sharing.shareAsync(file.uri, {
            mimeType: content.content_type,
            dialogTitle: `Save or share ${content.filename}`,
          });
        }
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not save this attachment.");
    } finally {
      setSavingId("");
    }
  };

  const openVideoInPlayer = async () => {
    if (!preview || preview.media_type !== "video" || Platform.OS === "web") return;
    setSavingId(preview.id);
    setActionError("");
    try {
      const file = await writeAttachmentToCache(requestId, preview);
      if (!(await file.canPreview({ mimeType: preview.content_type }))) {
        throw new Error("No compatible video player was found on this device. Use Save / Share instead.");
      }
      await file.preview({ title: preview.filename, mimeType: preview.content_type });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not open this video.");
    } finally {
      setSavingId("");
    }
  };

  const toggleRemoval = (id: string) => {
    const next = removed.has(id)
      ? removedIds.filter(item => item !== id)
      : [...removedIds, id];
    onRemovedIdsChange?.(next);
  };

  const deleteSavedAttachment = async (item: HelpAttachment) => {
    setDeletingId(item.id);
    setActionError("");
    try {
      const result = await removeHelpAttachment(requestId, item.id);
      if (!result.deleted) throw new Error("The attachment was not removed. Refresh and try again.");
      const remainingCount = Math.max(0, attachments.length - 1);
      setAttachmentState(current => current.requestId === requestId
        ? { ...current, attachments: current.attachments.filter(candidate => candidate.id !== item.id) }
        : current);
      setPreviewState(current => current?.requestId === requestId && current.content.id === item.id ? null : current);
      onAttachmentCountChange?.(remainingCount);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not remove this attachment.");
    } finally {
      setDeletingId("");
    }
  };

  const confirmDelete = (item: HelpAttachment, displayName: string) => {
    const message = `Permanently delete ${displayName} from this Help request? The request itself will remain saved. This action cannot be undone.`;
    if (Platform.OS === "web") {
      if (window.confirm(message)) void deleteSavedAttachment(item);
      return;
    }
    Alert.alert("Delete saved attachment?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete permanently", style: "destructive", onPress: () => void deleteSavedAttachment(item) },
    ]);
  };

  if (!loading && attachments.length === 0 && !error) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}><Ionicons name="images-outline" size={17} color={C.cyan} /></View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Saved attachments</Text>
          <Text style={styles.subtitle}>
            {loading ? "Loading saved photos and videos…" : `${visibleAttachments.length} available · ${attachments.length} saved`}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh saved attachments" onPress={load} disabled={loading || !!deletingId} style={styles.refresh}>
          {loading ? <ActivityIndicator color={C.cyan} size="small" /> : <Ionicons name="refresh-outline" size={17} color={C.cyan} />}
        </Pressable>
      </View>

      {error ? (
        <Pressable accessibilityRole="button" onPress={load} style={styles.errorRow}>
          <Ionicons name="cloud-offline-outline" size={17} color={C.orange} />
          <Text style={styles.errorText}>{error} Tap to retry.</Text>
        </Pressable>
      ) : null}

      {!loading && !error && attachments.length > 0 ? (
        <View style={styles.list}>
          {attachments.map((item, index) => {
            const displayName = displayAttachmentName(item.filename, item.media_type, index);
            const isRemoved = removed.has(item.id);
            const busy = loadingId === item.id || savingId === item.id || deletingId === item.id;
            return (
              <View key={item.id} style={[styles.item, isRemoved && styles.itemRemoved]}>
                <View style={styles.itemIcon}>
                  <Ionicons name={item.media_type === "video" ? "videocam-outline" : "image-outline"} size={20} color={C.cyan} />
                </View>
                <View style={styles.itemCopy}>
                  <Text style={styles.itemName} numberOfLines={1}>{displayName}</Text>
                  <Text style={styles.itemMeta}>{item.media_type === "unknown" ? "Unrecognized media" : item.media_type === "video" ? "Video" : "Image"} · {formatSize(item.size_bytes)}</Text>
                  {isRemoved ? <Text style={styles.removedLabel}>Will be removed when you save changes</Text> : null}
                </View>
                {!isRemoved ? (
                  <>
                    <Pressable accessibilityRole="button" accessibilityLabel={`View ${displayName}`} disabled={busy} onPress={() => void openAttachment(item, displayName)} style={styles.viewButton}>
                      {loadingId === item.id ? <ActivityIndicator color={C.cyan} size="small" /> : <Ionicons name="eye-outline" size={16} color={C.cyan} />}
                      <Text style={styles.viewText}>View</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Save or share ${displayName}`} disabled={busy} onPress={() => void saveAttachmentItem(item, displayName)} style={styles.iconActionButton}>
                      {savingId === item.id ? <ActivityIndicator color={C.cyan} size="small" /> : <Ionicons name="download-outline" size={16} color={C.cyan} />}
                    </Pressable>
                  </>
                ) : null}
                {editable ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${isRemoved ? "Restore" : "Remove"} ${displayName}`}
                    onPress={() => toggleRemoval(item.id)}
                    style={[styles.removeButton, isRemoved && styles.restoreButton]}
                  >
                    <Ionicons name={isRemoved ? "arrow-undo-outline" : "trash-outline"} size={15} color={isRemoved ? C.cyan : C.red} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${displayName} permanently`}
                    disabled={busy || !!deletingId}
                    onPress={() => confirmDelete(item, displayName)}
                    style={[styles.removeButton, styles.permanentDeleteButton, (busy || !!deletingId) && styles.disabled]}
                  >
                    {deletingId === item.id ? <ActivityIndicator color={C.red} size="small" /> : <Ionicons name="trash-outline" size={15} color={C.red} />}
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      ) : null}

      {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}

      {editable && removedIds.length > 0 ? (
        <Text style={styles.note}>Selected removals are applied only when you save the Help request. Closing the form discards these pending changes.</Text>
      ) : !editable && attachments.length > 0 ? (
        <Text style={styles.note}>View, save a copy, or permanently remove an attachment. Removing a file does not delete the Help request.</Text>
      ) : null}

      <Modal visible={!!preview} transparent={false} animationType="fade" onRequestClose={() => setPreviewState(null)} statusBarTranslucent>
        <View style={styles.viewer}>
          <View style={styles.viewerHeader}>
            <View style={styles.viewerHeaderCopy}>
              <Text style={styles.viewerTitle} numberOfLines={1}>{preview?.filename ?? "Attachment preview"}</Text>
              <Text style={styles.viewerMeta}>{preview ? `${preview.media_type.toUpperCase()} · ${formatSize(preview.size_bytes)}` : ""}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close attachment preview" onPress={() => setPreviewState(null)} style={styles.closeButton}>
              <Ionicons name="close" size={21} color={C.white} />
            </Pressable>
          </View>

          {preview?.media_type === "image" && preview.data_uri ? (
            <Image source={{ uri: preview.data_uri }} resizeMode="contain" style={styles.fullscreenImage} />
          ) : preview?.media_type === "video" ? (
            <View style={styles.viewerNotice}>
              <View style={styles.viewerNoticeIcon}><Ionicons name="videocam" size={34} color={C.cyan} /></View>
              <Text style={styles.viewerNoticeTitle}>Video attachment</Text>
              <Text style={styles.viewerNoticeText}>
                Open the video in a compatible device player, or save a copy to your device. RoadNexus keeps the original attached to this request until you delete it.
              </Text>
              {Platform.OS !== "web" ? (
                <Pressable accessibilityRole="button" disabled={!!savingId} onPress={() => void openVideoInPlayer()} style={styles.viewerSecondaryButton}>
                  {savingId === preview.id ? <ActivityIndicator color={C.cyan} /> : <Ionicons name="play-circle-outline" size={18} color={C.cyan} />}
                  <Text style={styles.viewerSecondaryText}>Open in video player</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={styles.viewerNotice}>
              <View style={styles.viewerNoticeIcon}><Ionicons name="document-outline" size={34} color={C.textSecondary} /></View>
              <Text style={styles.viewerNoticeTitle}>Preview unavailable</Text>
              <Text style={styles.viewerNoticeText}>This older attachment cannot be previewed here. You can still save a copy to inspect it with another app.</Text>
            </View>
          )}

          <View style={styles.viewerFooter}>
            <Pressable accessibilityRole="button" disabled={!preview || !!savingId} onPress={() => preview && void saveAttachment(preview)} style={[styles.saveButton, (!preview || !!savingId) && styles.disabled]}>
              {savingId === preview?.id ? <ActivityIndicator color={C.white} /> : <Ionicons name="download-outline" size={19} color={C.white} />}
              <Text style={styles.saveButtonText}>{Platform.OS === "web" ? "Download attachment" : "Save / Share attachment"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setPreviewState(null)} style={styles.viewerCancelButton}>
              <Text style={styles.viewerCancelText}>Close preview</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 12, gap: 10 },
  header: { flexDirection: "row", alignItems: "center", gap: 9 },
  headerIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: C.white, fontSize: 12, fontWeight: "900" },
  subtitle: { color: C.textSecondary, fontSize: 9 },
  refresh: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: C.surfaceLight },
  list: { gap: 7 },
  item: { flexDirection: "row", alignItems: "center", gap: 7, padding: 8, borderRadius: 11, backgroundColor: C.background, borderWidth: 1, borderColor: C.border },
  itemRemoved: { opacity: 0.58 },
  itemIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  itemCopy: { flex: 1, minWidth: 0, gap: 3 },
  itemName: { color: C.white, fontSize: 10, fontWeight: "800" },
  itemMeta: { color: C.textSecondary, fontSize: 9 },
  removedLabel: { color: C.orange, fontSize: 8, fontWeight: "700" },
  viewButton: { minWidth: 46, minHeight: 33, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 8, borderWidth: 1, borderColor: C.border, paddingHorizontal: 7 },
  viewText: { color: C.cyan, fontSize: 9, fontWeight: "800" },
  iconActionButton: { width: 31, height: 32, borderRadius: 8, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  removeButton: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#3B202B", alignItems: "center", justifyContent: "center" },
  permanentDeleteButton: { backgroundColor: "#38212A", borderWidth: 1, borderColor: "#633344" },
  restoreButton: { backgroundColor: C.surfaceLight },
  note: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 9, borderRadius: 9, backgroundColor: "#3A2B1B" },
  errorText: { color: "#FBBF74", fontSize: 10, lineHeight: 15, flex: 1 },
  disabled: { opacity: 0.55 },
  viewer: { flex: 1, backgroundColor: "#030914", paddingHorizontal: 16, paddingTop: Platform.OS === "web" ? 18 : 46, paddingBottom: 18 },
  viewerHeader: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  viewerHeaderCopy: { flex: 1, minWidth: 0, gap: 4 },
  viewerTitle: { color: C.white, fontSize: 14, fontWeight: "900" },
  viewerMeta: { color: C.textSecondary, fontSize: 10 },
  closeButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  fullscreenImage: { flex: 1, width: "100%", height: "100%", marginVertical: 12 },
  viewerNotice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 18 },
  viewerNoticeIcon: { width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: C.surface },
  viewerNoticeTitle: { color: C.white, fontSize: 17, fontWeight: "900", textAlign: "center" },
  viewerNoticeText: { maxWidth: 360, color: C.textSecondary, fontSize: 12, lineHeight: 19, textAlign: "center" },
  viewerSecondaryButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, borderWidth: 1, borderColor: "#24647A", backgroundColor: "#0E2C40", borderRadius: 11 },
  viewerSecondaryText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  viewerFooter: { gap: 9, paddingTop: 12 },
  saveButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderRadius: 13, backgroundColor: C.primary },
  saveButtonText: { color: C.white, fontSize: 12, fontWeight: "900" },
  viewerCancelButton: { minHeight: 42, alignItems: "center", justifyContent: "center" },
  viewerCancelText: { color: C.textSecondary, fontSize: 11, fontWeight: "700" },
});
