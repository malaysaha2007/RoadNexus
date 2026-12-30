import { Ionicons } from "@expo/vector-icons";
import { File } from "expo-file-system";
import { router } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS as C } from "@/constants/colors";
import { HELP_CATEGORIES } from "@/constants/helpData";
import type { HelpCategoryId } from "@/types/help";
import type { ReportLocation } from "@/types/report";
import type { StoredProfile } from "@/types/profile";
import LocationCard from "@/components/report/LocationCard";
import HelpMediaPickerCard, { type HelpMediaAsset } from "@/components/help/HelpMediaPickerCard";
import HelpRequestDetailModal from "@/components/help/HelpRequestDetailModal";
import SharePrivacyCard from "@/components/help/SharePrivacyCard";
import { api, useRecord } from "@/services/api";
import { buildHelpShareMessage, type HelpShareOptions } from "@/services/helpSharing";

const MAX_LOCATION_AGE_MS = 5 * 60 * 1000;
const MAX_ATTACHMENTS = 5;
const ALL_SHARING_ON: HelpShareOptions = {
  includePreciseLocation: true,
  includeLandmark: true,
  includeDescription: true,
  includeVehicleDetails: true,
  includeRegistration: true,
};

type HelpReceipt = {
  id: number;
  referenceId: string;
  title: string;
  description: string;
  created: string;
  latitude: number;
  longitude: number;
  locationCapturedAt: string | null;
  locationAccuracy: number | null;
  shareOptions: HelpShareOptions;
};

type HelpHistoryItem = {
  id: number;
  reference_id: string;
  title: string;
  category_code: HelpCategoryId;
  description: string;
  created: string;
  latitude: number;
  longitude: number;
  editable_until: string;
  edit_seconds_remaining: number;
  can_edit: boolean;
  attachment_count: number;
  share_options?: HelpShareOptions | null;
};

type HelpPreferences = { sosMessage?: string };
type HistoryFilter = "all" | "roadside" | "medical" | "fire" | "safety" | "other";
type QuickContact = { name: string; phone: string; savedAs?: string };

const HISTORY_FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "roadside", label: "Roadside" },
  { id: "medical", label: "Medical" },
  { id: "fire", label: "Fire" },
  { id: "safety", label: "Safety" },
  { id: "other", label: "Other" },
];

const CATEGORY_GUIDANCE: Record<HelpCategoryId, { title: string; message: string; icon: keyof typeof Ionicons.glyphMap; prompts: string[] }> = {
  accident: {
    title: "Accident or medical situation",
    message: "If anyone is in immediate danger or needs urgent care, call 112. Share only details you can safely confirm.",
    icon: "medkit-outline",
    prompts: ["Possible injury", "Multiple vehicles", "Road partly blocked", "Medical help needed"],
  },
  fuel: {
    title: "Fuel assistance",
    message: "Park away from moving traffic where possible. Do not walk along a live carriageway to find fuel or assistance.",
    icon: "water-outline",
    prompts: ["Fuel exhausted", "Low fuel warning", "Safe parking available", "Vehicle stopped roadside"],
  },
  breakdown: {
    title: "Vehicle breakdown",
    message: "Move out of moving traffic only if it is safe. Use hazard lights when appropriate and stay clear of live lanes.",
    icon: "car-outline",
    prompts: ["Flat tyre", "Engine problem", "Battery issue", "Vehicle blocking a lane"],
  },
  fire: {
    title: "Fire or smoke",
    message: "Move away from the vehicle and traffic if safe. Do not approach flames or smoke. Call 112 for an active fire or immediate danger.",
    icon: "flame-outline",
    prompts: ["Smoke visible", "Flames visible", "Occupants moved away", "Nearby traffic at risk"],
  },
  personal_safety: {
    title: "Personal safety",
    message: "Move to a safer public place if possible. If you feel threatened or are in immediate danger, call 112 directly.",
    icon: "shield-checkmark-outline",
    prompts: ["Feeling unsafe", "Stranded at an isolated place", "Threat nearby", "Police assistance needed"],
  },
  other: {
    title: "Other assistance",
    message: "Describe what is happening, who or what is affected, and any immediate risk to road users.",
    icon: "help-circle-outline",
    prompts: ["Road obstruction", "Traffic disruption", "Unsafe road condition", "Other assistance needed"],
  },
};

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

function cleanPhone(value: string) {
  return value.replace(/[^0-9+]/g, "");
}

function displayPhone(value: string) {
  return /^[6-9]\d{9}$/.test(value) ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;
}

function parsedDescription(value: string) {
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const landmarkLine = lines.find(line => /^landmark\s*·/i.test(line));
  const detailsLine = lines.find(line => /^situation details\s*·/i.test(line));
  return {
    narrative: lines.filter(line => !/^\s*(landmark|situation details)\s*·/i.test(line)).join("\n").trim(),
    landmark: landmarkLine?.replace(/^\s*landmark\s*·\s*/i, "").trim() ?? "",
    details: detailsLine?.replace(/^\s*situation details\s*·\s*/i, "").split(",").map(value => value.trim()).filter(Boolean) ?? [],
  };
}

function matchesHistoryFilter(item: HelpHistoryItem, filter: HistoryFilter) {
  const category = item.category_code;
  if (filter === "all") return true;
  if (filter === "roadside") return category === "breakdown" || category === "fuel";
  if (filter === "medical") return category === "accident";
  if (filter === "fire") return category === "fire";
  if (filter === "safety") return category === "personal_safety";
  return category === "other";
}

function StepCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepHeader}>
        <View style={styles.stepIcon}><Ionicons name={icon} size={19} color={C.cyan} /></View>
        <View style={styles.stepHeadingCopy}>
          <Text style={styles.stepTitle}>{title}</Text>
          <Text style={styles.stepSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <View style={styles.stepBody}>{children}</View>
    </View>
  );
}

export default function HelpScreen() {
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const [point, setPoint] = useState<ReportLocation | null>(null);
  const [pointCapturedAt, setPointCapturedAt] = useState<string | null>(null);
  const [pointAccuracy, setPointAccuracy] = useState<number | null>(null);
  const [mediaAssets, setMediaAssets] = useState<HelpMediaAsset[]>([]);
  const [mediaSkipped, setMediaSkipped] = useState(false);
  const [shareOptions, setShareOptions] = useState<HelpShareOptions>({ ...ALL_SHARING_ON });
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [editingRequest, setEditingRequest] = useState<HelpHistoryItem | null>(null);
  const [clockNow, setClockNow] = useState(0);
  const [receipt, setReceipt] = useState<HelpReceipt | null>(null);
  const [validationMessage, setValidationMessage] = useState("");
  const [shareError, setShareError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showCallConfirmation, setShowCallConfirmation] = useState(false);
  const [emergencyCallError, setEmergencyCallError] = useState("");
  const [pendingContact, setPendingContact] = useState<QuickContact | null>(null);
  const [contactCallError, setContactCallError] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HelpHistoryItem | null>(null);

  const { data: history, error: historyError, loading: historyLoading, retry: refreshHistory } =
    useRecord<HelpHistoryItem[]>("/help/requests");
  const { data: profile, error: profileError, loading: profileLoading, retry: refreshProfile } =
    useRecord<StoredProfile | null>("/profile");
  const { data: preferences } = useRecord<HelpPreferences>("/settings");

  const ownerName = profile?.name?.trim() || "";
  const ownerPossessive = ownerName ? `${ownerName}${ownerName.toLowerCase().endsWith("s") ? "'" : "'s"}` : "Your";
  const trustedContacts = useMemo(() => (profile?.contacts ?? [])
    .filter(contact => !!contact.phone?.trim())
    .slice(0, 5)
    .map((contact, index) => ({
      name: `${ownerPossessive} Emergency Contact No. ${index + 1}`,
      savedAs: contact.name?.trim() || "Trusted contact",
      phone: cleanPhone(contact.phone),
    })), [ownerPossessive, profile?.contacts]);

  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return (history ?? []).filter(item => {
      if (!matchesHistoryFilter(item, historyFilter)) return false;
      if (!query) return true;
      return [item.reference_id, String(item.id), item.title, item.description, formatTimestamp(item.created)]
        .join(" ").toLowerCase().includes(query);
    });
  }, [history, historyFilter, historySearch]);

  const selectedGuidance = selectedCategory ? CATEGORY_GUIDANCE[selectedCategory] : null;

  const editingRequestId = editingRequest?.id;
  useEffect(() => {
    if (editingRequestId === undefined) return;
    const timer = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [editingRequestId]);

  const editingSecondsLeft = editingRequest
    ? clockNow > 0
      ? Math.max(0, Math.ceil((new Date(editingRequest.editable_until).getTime() - clockNow) / 1000))
      : editingRequest.edit_seconds_remaining
    : 0;

  const submitRequest = async () => {
    if (isSaving) return;
    if (!selectedCategory) {
      setValidationMessage("Choose the assistance category that best describes your situation.");
      return;
    }
    if (!point) {
      setValidationMessage("Capture your current GPS location before saving this request.");
      return;
    }
    if (!editingRequest) {
      if (!pointCapturedAt) {
        setValidationMessage("Capture your current GPS location before saving this request.");
        return;
      }
      const age = Date.now() - new Date(pointCapturedAt).getTime();
      if (!Number.isFinite(age) || age < 0 || age > MAX_LOCATION_AGE_MS) {
        setValidationMessage("Your GPS fix is more than five minutes old. Refresh it before submitting.");
        return;
      }
    } else if (editingSecondsLeft <= 0) {
      setValidationMessage("The one-minute editing window has expired. This request can no longer be changed.");
      return;
    }

    const detailLines = [
      description.trim(),
      selectedDetails.length ? `Situation details · ${selectedDetails.join(", ")}` : "",
      landmark.trim() ? `Landmark · ${landmark.trim()}` : "",
    ].filter(Boolean);
    const payload = JSON.stringify({
      category: selectedCategory,
      description: detailLines.join("\n"),
      location: point,
      share_options: shareOptions,
    });

    setValidationMessage("");
    setIsSaving(true);
    try {
      const body = new FormData();
      body.append("payload", payload);
      for (const [index, asset] of mediaAssets.entries()) {
        if (Platform.OS === "web") {
          const response = await fetch(asset.uri);
          if (!response.ok) throw new Error("Could not read one of the selected attachments.");
          const filename = asset.fileName || (asset.type === "video" ? "help-video" : "help-photo");
          body.append("media", await response.blob(), filename);
        } else {
          const nativeFile = new File(asset.uri);
          const mimeExtension: Record<string, string> = {
            "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
            "video/mp4": "mp4", "video/quicktime": "mov", "video/3gpp": "3gp", "video/webm": "webm",
          };
          const inferredExtension = mimeExtension[asset.mimeType || nativeFile.type] || (asset.type === "video" ? "mp4" : "jpg");
          const filename = asset.fileName || (nativeFile.name.includes(".") ? nativeFile.name : `roadnexus-help-${index + 1}.${inferredExtension}`);
          body.append("media", nativeFile, filename);
        }
      }
      const result = await api<{ id: number; reference_id: string; created?: string; share_options?: HelpShareOptions }>(
        editingRequest ? `/help/requests/${editingRequest.id}` : "/help/requests",
        editingRequest ? "PUT" : "POST",
        body,
      );
      const categoryTitle = HELP_CATEGORIES.find(item => item.id === selectedCategory)?.title ?? selectedCategory;
      const created = result.created ?? editingRequest?.created ?? new Date().toISOString();
      setReceipt({
        id: result.id,
        referenceId: result.reference_id,
        title: categoryTitle,
        description: detailLines.join("\n"),
        created,
        latitude: point.latitude,
        longitude: point.longitude,
        locationCapturedAt: pointCapturedAt,
        locationAccuracy: pointAccuracy,
        shareOptions: result.share_options ?? { ...shareOptions },
      });
      setEditingRequest(null);
      setMediaAssets([]);
      setMediaSkipped(false);
      setShowRequestForm(false);
      setShareError("");
      void refreshHistory();
    } catch (error) {
      setValidationMessage(error instanceof Error ? error.message : "Could not save the assistance request. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const openEmergencyDialer = async () => {
    setEmergencyCallError("");
    try {
      await Linking.openURL("tel:112");
      setShowCallConfirmation(false);
    } catch {
      setEmergencyCallError("Your phone dialer could not be opened. If this is an emergency, dial 112 directly.");
      setShowCallConfirmation(false);
    }
  };

  const openContactDialer = async () => {
    if (!pendingContact) return;
    try {
      const phone = /^[6-9]\d{9}$/.test(pendingContact.phone) ? `+91${pendingContact.phone}` : pendingContact.phone;
      await Linking.openURL(`tel:${phone}`);
      setPendingContact(null);
    } catch {
      setContactCallError("The phone dialer could not be opened. Check the saved contact or dial manually.");
      setPendingContact(null);
    }
  };

  const shareAssistanceBrief = async (request?: HelpHistoryItem | HelpReceipt) => {
    const currentPoint = request
      ? { latitude: request.latitude, longitude: request.longitude }
      : point;
    const capturedAt = request
      ? ("locationCapturedAt" in request ? request.locationCapturedAt : null)
      : pointCapturedAt;
    const accuracyMeters = request
      ? ("locationAccuracy" in request ? request.locationAccuracy : null)
      : pointAccuracy;
    const requestOptions = request
      ? (
          ("share_options" in request ? request.share_options : undefined) ??
          ("shareOptions" in request ? request.shareOptions : undefined) ??
          shareOptions
        )
      : shareOptions;
    const isNewReceipt = !!request && "shareOptions" in request;
    if ((!request || isNewReceipt) && requestOptions.includePreciseLocation && currentPoint) {
      if (!capturedAt) {
        setShareError("This position has no verified capture time. Refresh GPS before sharing exact coordinates.");
        return;
      }
      const age = Date.now() - new Date(capturedAt).getTime();
      if (!Number.isFinite(age) || age < 0 || age > MAX_LOCATION_AGE_MS) {
        setShareError("Your GPS fix is older than five minutes. Refresh it before sharing exact coordinates.");
        return;
      }
    }
    const requestDescription = request?.description ?? [
      description.trim(),
      selectedDetails.length ? `Situation details · ${selectedDetails.join(", ")}` : "",
      landmark.trim() ? `Landmark · ${landmark.trim()}` : "",
    ].filter(Boolean).join("\n");
    const category = request?.title ?? HELP_CATEGORIES.find(item => item.id === selectedCategory)?.title ?? "Assistance needed";
    const referenceId = request && "reference_id" in request ? request.reference_id : request && "referenceId" in request ? request.referenceId : undefined;
    const created = request?.created;
    const message = buildHelpShareMessage({
      sosMessage: preferences?.sosMessage,
      referenceId,
      category,
      description: requestDescription,
      landmark: request ? "" : landmark.trim(),
      latitude: requestOptions.includePreciseLocation ? currentPoint?.latitude : null,
      longitude: requestOptions.includePreciseLocation ? currentPoint?.longitude : null,
      capturedAt,
      accuracyMeters,
      savedAt: created,
      profile,
      options: requestOptions,
    });
    setShareError("");
    try {
      await Share.share({ message, title: "RoadNexus assistance details" });
    } catch {
      setShareError("The phone sharing panel could not be opened on this device.");
    }
  };

  const resetForm = () => {
    setClockNow(0);
    setSelectedCategory(null);
    setSelectedDetails([]);
    setDescription("");
    setLandmark("");
    setPoint(null);
    setPointCapturedAt(null);
    setPointAccuracy(null);
    setMediaAssets([]);
    setMediaSkipped(false);
    setShareOptions({ ...ALL_SHARING_ON });
    setValidationMessage("");
    setShareError("");
    setReceipt(null);
    setEditingRequest(null);
    setShowRequestForm(false);
  };

  const beginEditRequest = (item: HelpHistoryItem) => {
    if (!item.can_edit || new Date(item.editable_until).getTime() <= Date.now()) {
      Alert.alert("Editing window closed", "Help requests can only be edited during the first minute after saving.");
      return;
    }
    const parsed = parsedDescription(item.description || "");
    setSelectedCategory(item.category_code);
    setSelectedDetails(parsed.details);
    setDescription(parsed.narrative);
    setLandmark(parsed.landmark);
    setPoint({ latitude: item.latitude, longitude: item.longitude });
    setPointCapturedAt(null);
    setPointAccuracy(null);
    setMediaAssets([]);
    setMediaSkipped(false);
    setShareOptions(item.share_options ?? { ...ALL_SHARING_ON });
    setValidationMessage("");
    setShareError("");
    setReceipt(null);
    setEditingRequest(item);
    setClockNow(Date.now());
    setSelectedHistoryItem(null);
    setShowRequestForm(true);
  };

  const startNewRequest = () => {
    if (showRequestForm) {
      resetForm();
      return;
    }
    resetForm();
    setShowRequestForm(true);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerIcon}><Ionicons name="hand-left-outline" size={26} color={C.white} /></View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>ROADNEXUS / ASSISTANCE</Text>
            <Text style={styles.pageTitle}>Get Help</Text>
          </View>
          <View style={styles.accountBadge}><View style={styles.accountDot} /><Text style={styles.accountBadgeText}>ACCOUNT</Text></View>
        </View>
        <Text style={styles.pageSubtitle}>Choose trusted contacts, raise a structured request or share your situation manually.</Text>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyTopRow}>
            <View style={styles.emergencyIcon}><Ionicons name="call-outline" size={23} color={C.white} /></View>
            <View style={styles.emergencyCopy}>
              <Text style={styles.emergencyEyebrow}>INDIA EMERGENCY HELPLINE</Text>
              <Text style={styles.emergencyTitle}>Emergency services</Text>
              <Text style={styles.emergencyNumber}>112</Text>
              <Text style={styles.emergencyDescription}>Police, fire and medical emergency assistance. Call directly if anyone is in immediate danger.</Text>
            </View>
          </View>
          {showCallConfirmation ? (
            <View style={styles.callConfirmation}>
              <Text style={styles.callConfirmationText}>This opens your phone dialer for a real call to 112. Continue only for an actual emergency.</Text>
              <View style={styles.confirmationActions}>
                <Pressable accessibilityRole="button" onPress={() => setShowCallConfirmation(false)} style={styles.cancelCallButton}><Text style={styles.cancelCallText}>Cancel</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => void openEmergencyDialer()} style={styles.confirmCallButton}><Ionicons name="call" size={16} color={C.white} /><Text style={styles.confirmCallText}>Open phone dialer</Text></Pressable>
              </View>
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => { setEmergencyCallError(""); setShowCallConfirmation(true); }} style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}>
              <Ionicons name="call-outline" size={18} color={C.white} /><Text style={styles.callButtonText}>Call emergency number 112</Text><Ionicons name="arrow-forward" size={17} color={C.white} />
            </Pressable>
          )}
          {emergencyCallError ? <Text style={styles.callError}>{emergencyCallError}</Text> : null}
          <Text style={styles.emergencyFootnote}>RoadNexus does not dispatch emergency services. The call is placed through your phone dialer after confirmation.</Text>
        </View>

        <View style={styles.criticalNotice}>
          <Ionicons name="shield-checkmark-outline" size={21} color={C.cyan} />
          <View style={styles.criticalNoticeCopy}>
            <Text style={styles.criticalNoticeTitle}>Know what a RoadNexus request does</Text>
            <Text style={styles.criticalNoticeText}>A request is saved to your signed-in account. It does not alert responders, confirm acceptance or dispatch assistance.</Text>
          </View>
        </View>

        <View style={styles.contactsSection}>
          <View style={styles.sectionTopLine}>
            <View style={styles.sectionLead}>
              <Text style={styles.sectionTitle}>{ownerPossessive} Emergency Contacts</Text>
              <Text style={styles.contactSubtitle}>Trusted phone numbers saved in your RoadNexus profile</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={styles.manageLink}><Text style={styles.manageLinkText}>Manage</Text><Ionicons name="chevron-forward" size={13} color={C.cyan} /></Pressable>
          </View>
          {profileLoading ? (
            <View style={styles.noContactsCard}><ActivityIndicator color={C.cyan} /><View style={styles.noContactsCopy}><Text style={styles.noContactsText}>Loading trusted contacts…</Text></View></View>
          ) : profileError ? (
            <Pressable accessibilityRole="button" onPress={refreshProfile} style={({ pressed }) => [styles.noContactsCard, pressed && styles.pressed]}>
              <Ionicons name="cloud-offline-outline" size={22} color={C.orange} /><View style={styles.noContactsCopy}><Text style={styles.noContactsTitle}>Couldn&apos;t load trusted contacts</Text><Text style={styles.noContactsText}>Tap to retry, or manage your contacts in your profile.</Text></View><Ionicons name="refresh-outline" size={17} color={C.cyan} />
            </Pressable>
          ) : trustedContacts.length ? (
            <View style={styles.contactCard}>
              {trustedContacts.map((contact, index) => (
                <View key={`${contact.phone}-${index}`} style={styles.contactRow}>
                  <View style={styles.contactAvatar}><Ionicons name="person-outline" size={17} color={C.cyan} /></View>
                  <View style={styles.contactCopy}>
                    <Text style={styles.contactName} numberOfLines={1}>{contact.name}</Text>
                    <Text style={styles.contactPhone}>{contact.savedAs} · {displayPhone(contact.phone)}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Prepare a call to ${contact.name}`} onPress={() => { setPendingContact(contact); setContactCallError(""); }} style={({ pressed }) => [styles.contactCallButton, pressed && styles.pressed]}>
                    <Ionicons name="call-outline" size={15} color={C.cyan} /><Text style={styles.contactCallText}>Call</Text>
                  </Pressable>
                </View>
              ))}
              {contactCallError ? <Text style={styles.inlineError}>{contactCallError}</Text> : null}
              {pendingContact ? (
                <View style={styles.contactConfirm}>
                  <Text style={styles.contactConfirmText}>Open the phone dialer for {pendingContact.name}?</Text>
                  <View style={styles.confirmationActions}>
                    <Pressable accessibilityRole="button" onPress={() => setPendingContact(null)} style={styles.cancelCallButton}><Text style={styles.cancelCallText}>Cancel</Text></Pressable>
                    <Pressable accessibilityRole="button" onPress={() => void openContactDialer()} style={styles.confirmCallButton}><Ionicons name="call" size={15} color={C.white} /><Text style={styles.confirmCallText}>Continue</Text></Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={({ pressed }) => [styles.noContactsCard, pressed && styles.pressed]}>
              <Ionicons name="people-outline" size={22} color={C.textSecondary} /><View style={styles.noContactsCopy}><Text style={styles.noContactsTitle}>No phone contacts available</Text><Text style={styles.noContactsText}>Add a trusted contact to your profile for quick dial access.</Text></View><Ionicons name="chevron-forward" size={17} color={C.cyan} />
            </Pressable>
          )}
          <Text style={styles.contactFootnote}>Calling a saved contact opens your phone dialer. RoadNexus does not call or message contacts automatically.</Text>
        </View>

        <View style={styles.raiseActions}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showRequestForm }} onPress={startNewRequest} style={({ pressed }) => [styles.raiseButton, pressed && styles.pressed]}>
            <Ionicons name={showRequestForm ? "close-circle-outline" : "add-circle-outline"} size={21} color={C.white} />
            <Text style={styles.raiseButtonText}>{showRequestForm ? "Close Request Form" : "Raise A Help Request"}</Text>
            <Ionicons name={showRequestForm ? "chevron-up" : "arrow-forward"} size={18} color={C.white} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void shareAssistanceBrief(receipt ?? undefined)} style={({ pressed }) => [styles.manualShareButton, pressed && styles.pressed]}>
            <Ionicons name="share-social-outline" size={18} color={C.cyan} /><Text style={styles.manualShareText}>Share your current situation manually</Text>
          </Pressable>
          {shareError ? <Text style={styles.inlineError}>{shareError}</Text> : null}
        </View>

        {showRequestForm ? (
          <View style={styles.formPanel}>
            <View style={styles.formPanelHeader}>
              <View style={styles.formPanelIcon}><Ionicons name="clipboard-outline" size={19} color={C.cyan} /></View>
              <View style={styles.formPanelHeading}><Text style={styles.formPanelTitle}>{editingRequest ? "Edit help request" : "New assistance request"}</Text><Text style={styles.formPanelSubtitle}>{editingRequest ? `Reference ${editingRequest.reference_id} · ${editingSecondsLeft}s left to save` : "Complete the cards below in sequence. You can keep details brief."}</Text></View>
            </View>
            {receipt && !editingRequest ? (
              <View style={styles.successCard}>
                <View style={styles.successHeader}><View style={styles.successIcon}><Ionicons name="checkmark-circle" size={25} color={C.green} /></View><View style={styles.successHeadingWrap}><Text style={styles.successTitle}>Request saved to your account</Text><Text style={styles.successSubtitle}>Your help request is recorded in RoadNexus history.</Text></View></View>
                <View style={styles.previewDivider} />
                <PreviewRow label="Reference ID" value={receipt.referenceId} />
                <PreviewRow label="Assistance" value={receipt.title} />
                <PreviewRow label="Saved at" value={formatTimestamp(receipt.created)} />
                <Text style={styles.successHint}>Open “View Your Raised Help Requests” below to inspect the request and its one-minute edit window.</Text>
                <Pressable accessibilityRole="button" onPress={() => { resetForm(); setShowRequestForm(true); }} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}><Ionicons name="add-circle-outline" size={19} color={C.cyan} /><Text style={styles.secondaryButtonText}>Raise another help request</Text></Pressable>
              </View>
            ) : (
              <>
                <StepCard icon="hand-left-outline" title="Assistance" subtitle="Select the category that best describes the support you need.">
                  <View style={styles.optionList}>
                    {HELP_CATEGORIES.map(option => {
                      const selected = selectedCategory === option.id;
                      return (
                        <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { setSelectedCategory(option.id); setSelectedDetails([]); setValidationMessage(""); }} style={({ pressed }) => [styles.optionCard, selected && styles.optionCardSelected, pressed && styles.pressed]}>
                          <View style={[styles.optionIcon, selected && styles.optionIconSelected]}><Ionicons name={option.icon} size={21} color={selected ? C.cyan : C.textSecondary} /></View>
                          <View style={styles.optionCopy}><Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>{option.title}</Text><Text style={styles.optionSubtitle}>{option.description}</Text></View>
                          <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>{selected ? <Ionicons name="checkmark" size={12} color={C.background} /> : null}</View>
                        </Pressable>
                      );
                    })}
                  </View>
                  {selectedGuidance ? (
                    <View style={styles.guidanceCard}>
                      <View style={styles.guidanceHeader}><View style={styles.guidanceIcon}><Ionicons name={selectedGuidance.icon} size={18} color={C.cyan} /></View><View style={styles.guidanceCopy}><Text style={styles.guidanceTitle}>{selectedGuidance.title}</Text><Text style={styles.guidanceText}>{selectedGuidance.message}</Text></View></View>
                      <Text style={styles.quickDetailsLabel}>QUICK DETAILS · OPTIONAL</Text>
                      <View style={styles.quickDetailWrap}>{selectedGuidance.prompts.map(prompt => { const active = selectedDetails.includes(prompt); return <Pressable key={prompt} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setSelectedDetails(current => active ? current.filter(item => item !== prompt) : [...current, prompt])} style={({ pressed }) => [styles.quickDetailChip, active && styles.quickDetailChipActive, pressed && styles.pressed]}>{active ? <Ionicons name="checkmark" size={12} color={C.cyan} /> : null}<Text style={[styles.quickDetailText, active && styles.quickDetailTextActive]}>{prompt}</Text></Pressable>; })}</View>
                    </View>
                  ) : null}
                </StepCard>

                <StepCard icon="document-text-outline" title="Add Useful Details" subtitle="Share only what you can safely confirm. You can keep this brief.">
                  <Text style={styles.inputLabel}>SITUATION DESCRIPTION</Text>
                  <TextInput value={description} onChangeText={setDescription} placeholder="What happened? Is anyone injured? What support is needed?" placeholderTextColor="#71839C" style={[styles.textInput, styles.descriptionInput]} multiline maxLength={1000} textAlignVertical="top" accessibilityLabel="Situation description" />
                  <Text style={styles.characterCount}>{description.length}/1000</Text>
                  <View style={styles.inputDivider} />
                  <Text style={styles.inputLabel}>LANDMARK OR ROAD NAME</Text>
                  <TextInput value={landmark} onChangeText={setLandmark} placeholder="e.g. NH-48 near the next exit or a recognisable junction" placeholderTextColor="#71839C" style={styles.textInput} maxLength={120} returnKeyType="done" accessibilityLabel="Landmark or road name" />
                  <Text style={styles.fieldHintText}>The landmark and selected quick details are saved with your request. GPS coordinates are stored separately.</Text>
                </StepCard>

                <StepCard icon="navigate-outline" title="Confirm Your Location" subtitle="A recent GPS position is required for a new request.">
                  <LocationCard location={point} onLocationChange={value => { setPoint(value); setValidationMessage(""); }} onCaptureMetadataChange={metadata => { setPointCapturedAt(metadata.capturedAt); setPointAccuracy(metadata.accuracyMeters); setValidationMessage(""); }} />
                  {pointCapturedAt ? <View style={styles.locationFreshness}><Ionicons name="time-outline" size={14} color={C.green} /><Text style={styles.locationFreshnessText}>GPS captured at {new Date(pointCapturedAt).toLocaleTimeString()}</Text>{pointAccuracy !== null ? <Text style={styles.locationFreshnessText}>Approx. ±{Math.round(pointAccuracy)} m</Text> : null}</View> : editingRequest && point ? <Text style={styles.fieldHintText}>Editing retains the location saved with this request. Capture a new fix above if your position has changed.</Text> : null}
                </StepCard>

                <StepCard icon="shield-checkmark-outline" title="Sharing & Privacy Controls" subtitle="Choose what will be included if you manually share this request. All options start enabled.">
                  <SharePrivacyCard value={shareOptions} onChange={setShareOptions} />
                  <Text style={styles.privacyNote}>These choices only control the message you prepare for sharing. Saving a request does not send information to contacts or responders.</Text>
                </StepCard>

                <StepCard icon="images-outline" title="Photos & Videos" subtitle="Optional supporting evidence. You can skip this step.">
                  <HelpMediaPickerCard
                    media={mediaAssets}
                    onChange={items => { setMediaAssets(items); setMediaSkipped(false); }}
                    onSkip={() => { setMediaAssets([]); setMediaSkipped(true); }}
                    skipped={mediaSkipped}
                    existingCount={editingRequest?.attachment_count ?? 0}
                    maxItems={MAX_ATTACHMENTS}
                  />
                </StepCard>

                {validationMessage ? <View style={styles.validationNotice} accessibilityRole="alert"><Ionicons name="alert-circle-outline" size={17} color={C.red} /><Text style={styles.validationText}>{validationMessage}</Text></View> : null}
                <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => void submitRequest()} style={({ pressed }) => [styles.submitButton, (pressed || isSaving) && styles.pressed, isSaving && styles.submitButtonDisabled]}>
                  {isSaving ? <ActivityIndicator color={C.white} /> : <Ionicons name="hand-left-outline" size={20} color={C.white} />}
                  <Text style={styles.submitButtonText}>{isSaving ? (editingRequest ? "Updating request…" : "Saving request…") : editingRequest ? "Save Changes" : "Submit Assistance Request"}</Text>
                  {!isSaving ? <Ionicons name="arrow-forward" size={19} color={C.white} /> : null}
                </Pressable>
                <Text style={styles.submitFootnote}>This records a private account request. It does not contact emergency services, notify trusted contacts or dispatch roadside assistance.</Text>
              </>
            )}
          </View>
        ) : null}

        {receipt && !showRequestForm ? (
          <View style={styles.savedToast}>
            <Ionicons name="checkmark-circle" size={20} color={C.green} />
            <View style={styles.savedToastCopy}><Text style={styles.savedToastTitle}>Help request saved</Text><Text style={styles.savedToastText}>Reference {receipt.referenceId} · {receipt.title}</Text></View>
            <Pressable onPress={() => setShowRequestForm(true)}><Text style={styles.savedToastLink}>View</Text></Pressable>
          </View>
        ) : null}

        <View style={styles.historyHeader}>
          <View style={styles.historyHeadingCopy}><Text style={styles.historyTitle}>View Your Raised Help Requests</Text><Text style={styles.historySubtitle}>Search, filter and review requests saved to your account</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh raised help requests" disabled={historyLoading} onPress={refreshHistory} style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed, historyLoading && styles.disabled]}>{historyLoading ? <ActivityIndicator color={C.cyan} /> : <Ionicons name="refresh-outline" size={19} color={C.cyan} />}</Pressable>
        </View>

        {historyError ? (
          <Pressable accessibilityRole="button" onPress={refreshHistory} style={styles.historyStateCard}><Ionicons name="cloud-offline-outline" size={22} color={C.orange} /><View style={styles.historyStateCopy}><Text style={styles.historyStateTitle}>Couldn&apos;t load raised requests</Text><Text style={styles.historyStateText}>Tap to retry. Your Help screen remains available.</Text></View></Pressable>
        ) : !history ? (
          <View style={styles.historyStateCard}><ActivityIndicator color={C.cyan} /><Text style={styles.historyStateText}>Loading your raised requests…</Text></View>
        ) : history.length === 0 ? (
          <View style={[styles.historyStateCard, styles.historyEmptyCard]}><View style={styles.historyEmptyIcon}><Ionicons name="file-tray-outline" size={23} color={C.textSecondary} /></View><Text style={[styles.historyStateTitle, styles.historyEmptyText]}>No raised help requests yet</Text><Text style={[styles.historyStateText, styles.historyEmptyText]}>Requests you submit will appear here with a reference ID.</Text></View>
        ) : (
          <View style={styles.historyContainer}>
            <View style={styles.historyTools}>
              <View style={styles.historySearchBox}><Ionicons name="search-outline" size={17} color={C.textSecondary} /><TextInput value={historySearch} onChangeText={setHistorySearch} placeholder="Search requests or reference ID" placeholderTextColor="#71839C" style={styles.historySearchInput} returnKeyType="search" accessibilityLabel="Search raised help requests" />{historySearch ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setHistorySearch("")}><Ionicons name="close-circle" size={17} color={C.textSecondary} /></Pressable> : null}</View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>{HISTORY_FILTERS.map(filter => { const active = historyFilter === filter.id; return <Pressable key={filter.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setHistoryFilter(filter.id)} style={[styles.filterChip, active && styles.filterChipActive]}><Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{filter.label}</Text></Pressable>; })}</ScrollView>
            </View>
            {filteredHistory.length ? (
              <View style={styles.historyList}>{filteredHistory.map(item => (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View help request ${item.title}, reference ${item.reference_id}`} onPress={() => { setShareOptions(item.share_options ?? { ...ALL_SHARING_ON }); setSelectedHistoryItem(item); }} style={({ pressed }) => [styles.historyItem, pressed && styles.pressed]}>
                  <View style={styles.historyItemIcon}><Ionicons name="hand-left-outline" size={18} color={C.cyan} /></View>
                  <View style={styles.historyItemCopy}><View style={styles.historyItemTitleRow}><Text style={styles.historyItemTitle} numberOfLines={1}>{item.title}</Text><Text style={styles.historyReference}>{item.reference_id}</Text></View><Text style={styles.historyItemDescription} numberOfLines={2}>{item.description || "No additional details provided."}</Text><Text style={styles.historyItemDate}>{formatTimestamp(item.created)} · {item.attachment_count} attachment(s)</Text></View>
                  {item.can_edit ? <View style={styles.editAvailableBadge}><Text style={styles.editAvailableText}>EDIT</Text></View> : <View style={styles.savedBadge}><View style={styles.savedDot} /><Text style={styles.savedBadgeText}>SAVED</Text></View>}
                  <Ionicons name="chevron-forward" size={16} color={C.textSecondary} />
                </Pressable>
              ))}<Text style={styles.historyFootnote}>Showing {filteredHistory.length} of up to 20 recent account requests. Newly raised requests can be edited for one minute after saving.</Text></View>
            ) : (
              <View style={[styles.historyStateCard, styles.historyEmptyCard]}><View style={styles.historyEmptyIcon}><Ionicons name="search-outline" size={22} color={C.textSecondary} /></View><Text style={[styles.historyStateTitle, styles.historyEmptyText]}>No matching requests</Text><Text style={[styles.historyStateText, styles.historyEmptyText]}>Try another search term or category filter.</Text></View>
            )}
          </View>
        )}

        <HelpRequestDetailModal
          request={selectedHistoryItem}
          onClose={() => { setSelectedHistoryItem(null); setShareOptions({ ...ALL_SHARING_ON }); }}
          onEdit={beginEditRequest}
          sosMessage={preferences?.sosMessage}
          shareOptions={shareOptions}
          onShareOptionsChange={setShareOptions}
          profile={profile}
        />
        <View style={styles.footer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.previewRow}><Text style={styles.previewRowLabel}>{label}</Text><Text style={styles.previewRowValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 38 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIcon: { width: 54, height: 54, borderRadius: 17, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  headerTextWrap: { flex: 1, minWidth: 0 },
  eyebrow: { color: C.cyan, fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  pageTitle: { color: C.white, fontSize: 27, fontWeight: "900", marginTop: 3 },
  accountBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#103447", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  accountDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.cyan },
  accountBadgeText: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  pageSubtitle: { color: C.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 18, marginBottom: 18 },
  emergencyCard: { backgroundColor: "#321D27", borderColor: "#74404A", borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 15 },
  emergencyTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  emergencyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#7F2938", alignItems: "center", justifyContent: "center" },
  emergencyCopy: { flex: 1, minWidth: 0 },
  emergencyEyebrow: { color: "#F4A9B2", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  emergencyTitle: { color: C.white, fontSize: 15, fontWeight: "800", marginTop: 3 },
  emergencyNumber: { color: "#FCA5A5", fontSize: 29, lineHeight: 34, fontWeight: "900", marginTop: 2 },
  emergencyDescription: { color: "#E7BCC1", fontSize: 11, lineHeight: 17, marginTop: 3 },
  callButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: "#B83245", borderRadius: 13, marginTop: 15, paddingHorizontal: 12 },
  callButtonText: { color: C.white, fontSize: 13, fontWeight: "800", flex: 1, textAlign: "center" },
  callConfirmation: { backgroundColor: "#241820", borderRadius: 13, padding: 12, marginTop: 14 },
  callConfirmationText: { color: "#F3D7DA", fontSize: 11, lineHeight: 17 },
  confirmationActions: { flexDirection: "row", gap: 9, marginTop: 12 },
  cancelCallButton: { minHeight: 42, flex: 1, borderWidth: 1, borderColor: "#9D6570", borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  cancelCallText: { color: "#F3D7DA", fontSize: 11, fontWeight: "800" },
  confirmCallButton: { minHeight: 42, flex: 1.5, flexDirection: "row", gap: 7, backgroundColor: "#B83245", borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  confirmCallText: { color: C.white, fontSize: 11, fontWeight: "800" },
  emergencyFootnote: { color: "#D1AAB0", fontSize: 9, lineHeight: 14, marginTop: 11 },
  callError: { color: "#FCA5A5", fontSize: 10, lineHeight: 15, marginTop: 9 },
  criticalNotice: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: "#102B3D", borderColor: "#1B5367", borderWidth: 1, borderRadius: 15, padding: 14, marginBottom: 24 },
  criticalNoticeCopy: { flex: 1, gap: 4 },
  criticalNoticeTitle: { color: C.white, fontSize: 12, fontWeight: "800" },
  criticalNoticeText: { color: "#C2D6E4", fontSize: 10, lineHeight: 16 },
  contactsSection: { marginBottom: 22 },
  sectionTopLine: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 11 },
  sectionLead: { flex: 1, gap: 4 },
  sectionTitle: { color: C.white, fontSize: 17, fontWeight: "900" },
  contactSubtitle: { color: C.textSecondary, fontSize: 11, lineHeight: 16 },
  manageLink: { flexDirection: "row", alignItems: "center", gap: 3, paddingVertical: 7, paddingLeft: 8 },
  manageLinkText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  contactCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 13 },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  contactAvatar: { width: 37, height: 37, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  contactCopy: { flex: 1, minWidth: 0, gap: 3 },
  contactName: { color: C.white, fontSize: 11, fontWeight: "800" },
  contactPhone: { color: C.textSecondary, fontSize: 10 },
  contactCallButton: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 5, borderColor: "#1B5367", borderWidth: 1, borderRadius: 10, backgroundColor: "#103447", paddingHorizontal: 10 },
  contactCallText: { color: C.cyan, fontSize: 10, fontWeight: "800" },
  contactConfirm: { paddingVertical: 12, gap: 2 },
  contactConfirmText: { color: C.white, fontSize: 11, fontWeight: "700" },
  noContactsCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 15, borderRadius: 15, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  noContactsCopy: { flex: 1, gap: 4 },
  noContactsTitle: { color: C.white, fontSize: 12, fontWeight: "800" },
  noContactsText: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  contactFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, marginTop: 8 },
  raiseActions: { gap: 10, marginBottom: 18 },
  raiseButton: { minHeight: 57, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 17, borderRadius: 15, backgroundColor: C.primary },
  raiseButtonText: { color: C.white, fontSize: 14, fontWeight: "900", flex: 1, textAlign: "center" },
  manualShareButton: { minHeight: 47, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderWidth: 1, borderColor: "#1B5367", backgroundColor: "#0E2C40", borderRadius: 13, paddingHorizontal: 12 },
  manualShareText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  formPanel: { backgroundColor: "#0A172A", borderWidth: 1, borderColor: C.border, borderRadius: 20, padding: 13, gap: 13, marginBottom: 12 },
  formPanelHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 2, paddingTop: 2 },
  formPanelIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  formPanelHeading: { flex: 1, gap: 3 },
  formPanelTitle: { color: C.white, fontSize: 15, fontWeight: "900" },
  formPanelSubtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  stepCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 17, padding: 13, gap: 13 },
  stepHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  stepHeadingCopy: { flex: 1, minWidth: 0, gap: 3 },
  stepTitle: { color: C.white, fontSize: 14, fontWeight: "900" },
  stepSubtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  stepBody: { gap: 11 },
  optionList: { gap: 8 },
  optionCard: { minHeight: 69, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.background, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 10 },
  optionCardSelected: { borderColor: C.cyan, backgroundColor: "#10283D" },
  optionIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  optionIconSelected: { backgroundColor: "#103D50" },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { color: C.white, fontSize: 11, fontWeight: "800" },
  optionTitleSelected: { color: C.cyan },
  optionSubtitle: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  radioOuter: { width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, borderColor: "#60718A", alignItems: "center", justifyContent: "center" },
  radioOuterSelected: { borderColor: C.cyan, backgroundColor: C.cyan },
  guidanceCard: { backgroundColor: "#0E2C40", borderColor: "#1B5367", borderWidth: 1, borderRadius: 14, padding: 12, gap: 9 },
  guidanceHeader: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  guidanceIcon: { width: 33, height: 33, borderRadius: 10, backgroundColor: "#143D54", alignItems: "center", justifyContent: "center" },
  guidanceCopy: { flex: 1, gap: 4 },
  guidanceTitle: { color: C.white, fontSize: 11, fontWeight: "900" },
  guidanceText: { color: "#C4D7E4", fontSize: 9, lineHeight: 15 },
  quickDetailsLabel: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  quickDetailWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  quickDetailChip: { minHeight: 30, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 9, paddingVertical: 6 },
  quickDetailChipActive: { borderColor: C.cyan, backgroundColor: "#123B50" },
  quickDetailText: { color: C.textSecondary, fontSize: 9, fontWeight: "700" },
  quickDetailTextActive: { color: C.cyan },
  inputLabel: { color: C.cyan, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  textInput: { color: C.white, backgroundColor: C.background, borderColor: C.border, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, fontSize: 13 },
  descriptionInput: { minHeight: 105, lineHeight: 19, textAlignVertical: "top" },
  characterCount: { color: C.textSecondary, fontSize: 10, textAlign: "right", marginTop: -6 },
  inputDivider: { height: 1, backgroundColor: C.border, marginVertical: 2 },
  fieldHintText: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  locationFreshness: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingHorizontal: 4 },
  locationFreshnessText: { color: C.green, fontSize: 10, fontWeight: "700" },
  privacyNote: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  validationNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 11, borderRadius: 10, backgroundColor: "#3A2028" },
  validationText: { color: "#FCA5A5", fontSize: 11, flex: 1, lineHeight: 16 },
  submitButton: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: C.primary, borderRadius: 15, paddingHorizontal: 17 },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: C.white, fontSize: 13, fontWeight: "900", flex: 1, textAlign: "center" },
  submitFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 15, textAlign: "center", paddingHorizontal: 6 },
  successCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  successHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  successIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#15372F", alignItems: "center", justifyContent: "center" },
  successHeadingWrap: { flex: 1 },
  successTitle: { color: C.white, fontSize: 14, fontWeight: "900" },
  successSubtitle: { color: C.textSecondary, fontSize: 10, marginTop: 3 },
  previewDivider: { height: 1, backgroundColor: C.border, marginVertical: 5 },
  previewRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 6 },
  previewRowLabel: { color: C.textSecondary, fontSize: 10, fontWeight: "700" },
  previewRowValue: { color: C.white, fontSize: 10, fontWeight: "800", flex: 1, textAlign: "right" },
  successHint: { color: C.textSecondary, fontSize: 9, lineHeight: 14, marginTop: 4 },
  secondaryButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderColor: C.border, borderWidth: 1, borderRadius: 12, marginTop: 5 },
  secondaryButtonText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  savedToast: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 13, padding: 12, marginTop: 5 },
  savedToastCopy: { flex: 1, gap: 3 },
  savedToastTitle: { color: C.white, fontSize: 11, fontWeight: "800" },
  savedToastText: { color: C.textSecondary, fontSize: 9 },
  savedToastLink: { color: C.cyan, fontSize: 10, fontWeight: "900" },
  historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 25, marginBottom: 13 },
  historyHeadingCopy: { flex: 1, gap: 4 },
  historyTitle: { color: C.white, fontSize: 16, fontWeight: "900" },
  historySubtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  refreshButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.5 },
  historyStateCard: { minHeight: 112, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, padding: 17, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyEmptyCard: { flexDirection: "column", alignItems: "center", justifyContent: "center", paddingHorizontal: 22, paddingVertical: 24 },
  historyStateCopy: { flex: 1, gap: 5, minWidth: 0 },
  historyStateTitle: { color: C.white, fontSize: 13, fontWeight: "800", textAlign: "center" },
  historyStateText: { color: C.textSecondary, fontSize: 11, lineHeight: 17, textAlign: "center" },
  historyEmptyText: { width: "100%", flexShrink: 1 },
  historyEmptyIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyContainer: { gap: 10 },
  historyTools: { gap: 10 },
  historySearchBox: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.surface, paddingHorizontal: 12 },
  historySearchInput: { flex: 1, minWidth: 0, color: C.white, fontSize: 11, paddingVertical: 8 },
  filterRow: { gap: 7, paddingRight: 10 },
  filterChip: { minHeight: 31, justifyContent: "center", borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 12 },
  filterChipActive: { borderColor: C.cyan, backgroundColor: "#103447" },
  filterChipText: { color: C.textSecondary, fontSize: 9, fontWeight: "800" },
  filterChipTextActive: { color: C.cyan },
  historyList: { paddingHorizontal: 13, paddingVertical: 4, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.border },
  historyItemIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyItemCopy: { flex: 1, minWidth: 0, gap: 4 },
  historyItemTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  historyItemTitle: { color: C.white, fontSize: 11, fontWeight: "800", flex: 1 },
  historyReference: { color: C.cyan, fontSize: 9, fontWeight: "900" },
  historyItemDescription: { color: C.textSecondary, fontSize: 9, lineHeight: 14 },
  historyItemDate: { color: C.textSecondary, fontSize: 8, marginTop: 2 },
  savedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: "#103447" },
  savedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan },
  savedBadgeText: { color: C.cyan, fontSize: 8, fontWeight: "900" },
  editAvailableBadge: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: "#123B32" },
  editAvailableText: { color: C.green, fontSize: 8, fontWeight: "900" },
  historyFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, paddingVertical: 11 },
  inlineError: { color: "#FCA5A5", fontSize: 10, lineHeight: 15, marginTop: 8, textAlign: "center" },
  contactCallButtonPressed: { opacity: 0.8 },
  pressed: { opacity: 0.78 },
  footer: { height: 22 },
});
