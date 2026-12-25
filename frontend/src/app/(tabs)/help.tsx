import { themedStyles, useColors } from "@/services/appTheme";
import { usePreferences } from "@/services/preferences";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { HELP_CATEGORIES } from "@/constants/helpData";
import type { HelpCategoryId } from "@/types/help";
import type { ReportLocation } from "@/types/report";
import type { StoredProfile } from "@/types/profile";
import LocationCard from "@/components/report/LocationCard";
import { api, useRecord } from "@/services/api";
import HelpRequestDetailModal from "@/components/help/HelpRequestDetailModal";
import SharePrivacyCard from "@/components/help/SharePrivacyCard";
import { buildHelpShareMessage, type HelpShareOptions } from "@/services/helpSharing";

type HelpReceipt = {
  id: number;
  category: string;
  description: string;
  location: string;
  requestedAt: string;
  latitude: number;
  longitude: number;
  locationCapturedAt: string;
  locationAccuracy: number | null;
};

type HelpHistoryItem = {
  id: number;
  title: string;
  description: string;
  created: string;
  latitude: number;
  longitude: number;
};

type HistoryFilter = "all" | "roadside" | "medical" | "fire" | "safety" | "other";
type QuickContact = { name: string; phone: string };

const MAX_LOCATION_AGE_MS = 5 * 60 * 1000;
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
    message: "If someone is in immediate danger or needs urgent emergency care, call 112. Share only details you can safely confirm.",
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

function matchesHistoryFilter(item: HelpHistoryItem, filter: HistoryFilter) {
  const title = item.title.toLowerCase();
  if (filter === "all") return true;
  if (filter === "roadside") return title.includes("breakdown") || title.includes("fuel");
  if (filter === "medical") return title.includes("accident") || title.includes("medical");
  if (filter === "fire") return title.includes("fire");
  if (filter === "safety") return title.includes("safety") || title.includes("police");
  return title.includes("other");
}

function cleanPhone(value: string) {
  return value.replace(/[^0-9+]/g, "");
}

function displayPhone(value: string) {
  return /^[6-9]\d{9}$/.test(value) ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;
}

export default function HelpScreen() {
  const C = useColors();
  const styles = useStyles();
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const [validationMessage, setValidationMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [point, setPoint] = useState<ReportLocation | null>(null);
  const [pointCapturedAt, setPointCapturedAt] = useState<string | null>(null);
  const [pointAccuracy, setPointAccuracy] = useState<number | null>(null);
  const {data:preferences,status:prefStatus} = usePreferences();
  const [customShare, setShareOptions] = useState<HelpShareOptions>();
  const shareOptions = customShare ?? {
    includePreciseLocation: (prefStatus==="ready" || prefStatus==="saving") && preferences.sosLocation,
    includeLandmark: true,
    includeDescription: true,
    includeVehicleDetails: false,
    includeRegistration: false,
  };
  const [receipt, setReceipt] = useState<HelpReceipt | null>(null);
  const [showCallConfirmation, setShowCallConfirmation] = useState(false);
  const [emergencyCallError, setEmergencyCallError] = useState("");
  const [contactCallError, setContactCallError] = useState("");
  const [pendingContact, setPendingContact] = useState<QuickContact | null>(null);
  const [shareError, setShareError] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HelpHistoryItem | null>(null);

  const { data: history, error: historyError, loading: historyLoading, retry: refreshHistory } =
    useRecord<HelpHistoryItem[]>("/help/history");
  const { data: profile, error: profileError, loading: profileLoading, retry: refreshProfile } = useRecord<StoredProfile | null>("/profile");


  const trustedContacts = useMemo(() => {
    return (profile?.contacts ?? [])
      .filter(contact => !!contact.phone?.trim())
      .slice(0, 3)
      .map((contact, index) => ({
        name: contact.name?.trim() || `Emergency contact ${index + 1}`,
        phone: cleanPhone(contact.phone),
      }));
  }, [profile?.contacts]);

  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return (history ?? []).filter(item => {
      if (!matchesHistoryFilter(item, historyFilter)) return false;
      if (!query) return true;
      return [String(item.id), item.title, item.description, formatTimestamp(item.created)]
        .join(" ").toLowerCase().includes(query);
    }).slice(0, 5);
  }, [history, historyFilter, historySearch]);

  const selectedGuidance = selectedCategory ? CATEGORY_GUIDANCE[selectedCategory] : null;

  const submitRequest = async () => {
    if (isSaving) return;
    if (!selectedCategory) {
      setValidationMessage("Select the type of assistance you need.");
      return;
    }
    if (!point || !pointCapturedAt) {
      setValidationMessage("Capture your current GPS location before saving the request.");
      return;
    }
    const locationAge = Date.now() - new Date(pointCapturedAt).getTime();
    if (!Number.isFinite(locationAge) || locationAge < 0 || locationAge > MAX_LOCATION_AGE_MS) {
      setValidationMessage("Your GPS location is more than five minutes old. Refresh it before saving.");
      return;
    }

    const detailLines = [
      description.trim(),
      selectedDetails.length ? `Situation details · ${selectedDetails.join(", ")}` : "",
      landmark.trim() ? `Landmark · ${landmark.trim()}` : "",
    ].filter(Boolean);
    const details = detailLines.join("\n");

    setValidationMessage("");
    setIsSaving(true);
    try {
      const result = await api<{ id: number }>("/help", "POST", {
        category: selectedCategory,
        description: details,
        location: point,
      });
      const categoryTitle = HELP_CATEGORIES.find(item => item.id === selectedCategory)?.title ?? selectedCategory;
      setReceipt({
        id: result.id,
        category: categoryTitle,
        description: details,
        location: landmark.trim() || `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`,
        requestedAt: new Date().toISOString(),
        latitude: point.latitude,
        longitude: point.longitude,
        locationCapturedAt: pointCapturedAt,
        locationAccuracy: pointAccuracy,
      });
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
      setEmergencyCallError("Your phone dialer could not be opened. If this is an emergency, call 112 directly from your phone.");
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
      setContactCallError("Your phone dialer could not be opened. Check the saved contact number or dial it manually.");
      setPendingContact(null);
    }
  };

  const shareAssistanceBrief = async (request?: HelpReceipt) => {
    const targetPoint = request
      ? { latitude: request.latitude, longitude: request.longitude }
      : point;
    const capturedAt = request?.locationCapturedAt ?? pointCapturedAt;
    const accuracyMeters = request?.locationAccuracy ?? pointAccuracy;

    if (!request && shareOptions.includePreciseLocation) {
      if (!targetPoint || !capturedAt) {
        setShareError("Capture your location or turn off exact GPS sharing before continuing.");
        return;
      }
      const age = Date.now() - new Date(capturedAt).getTime();
      if (!Number.isFinite(age) || age < 0 || age > MAX_LOCATION_AGE_MS) {
        setShareError("Your GPS location is more than five minutes old. Refresh it or turn off exact GPS sharing.");
        return;
      }
    }

    const requestDescription = request?.description ?? [
      description.trim(),
      selectedDetails.length ? `Situation details · ${selectedDetails.join(", ")}` : "",
      landmark.trim() ? `Landmark · ${landmark.trim()}` : "",
    ].filter(Boolean).join("\n");
    const category = request?.category ?? HELP_CATEGORIES.find(item => item.id === selectedCategory)?.title ?? "Assistance needed";
    const message = buildHelpShareMessage({
      sosMessage: preferences?.sosMessage,
      referenceId: request?.id,
      category,
      description: requestDescription,
      landmark: request ? "" : landmark.trim(),
      latitude: shareOptions.includePreciseLocation ? targetPoint?.latitude : null,
      longitude: shareOptions.includePreciseLocation ? targetPoint?.longitude : null,
      capturedAt,
      accuracyMeters,
      savedAt: request?.requestedAt,
      profile,
      options: shareOptions,
    });
    setShareError("");
    try {
      await Share.share({ message, title: "RoadNexus assistance details" });
    } catch {
      setShareError("The share sheet could not be opened on this device.");
    }
  };

  const resetForm = () => {
    setSelectedCategory(null);
    setSelectedDetails([]);
    setDescription("");
    setLandmark("");
    setValidationMessage("");
    setPoint(null);
    setPointCapturedAt(null);
    setPointAccuracy(null);
    setReceipt(null);
    setShareError("");
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerIcon}>
            <Ionicons name="hand-left-outline" size={26} color={C.text} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>ROADNEXUS / ASSISTANCE</Text>
            <Text style={styles.pageTitle}>Get Help</Text>
          </View>
          <View style={styles.accountBadge}>
            <View style={styles.accountDot} />
            <Text style={styles.accountBadgeText}>ACCOUNT</Text>
          </View>
        </View>

        <Text style={styles.pageSubtitle}>
          Prepare a clear assistance request, confirm your location and choose how to contact someone.
        </Text>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyTopRow}>
            <View style={styles.emergencyIcon}>
              <Ionicons name="call-outline" size={23} color={C.onSolid} />
            </View>
            <View style={styles.emergencyCopy}>
              <Text style={styles.emergencyEyebrow}>INDIA EMERGENCY HELPLINE</Text>
              <Text style={styles.emergencyTitle}>Emergency services</Text>
              <Text style={styles.emergencyNumber}>112</Text>
              <Text style={styles.emergencyDescription}>
                Police, fire and medical emergency assistance. Call directly if anyone is in immediate danger.
              </Text>
            </View>
          </View>
          {showCallConfirmation ? (
            <View style={styles.callConfirmation}>
              <Text style={styles.callConfirmationText}>
                This opens your phone dialer for a real call to 112. Continue only for an actual emergency.
              </Text>
              <View style={styles.confirmationActions}>
                <Pressable accessibilityRole="button" onPress={() => setShowCallConfirmation(false)} style={({ pressed }) => [styles.cancelCallButton, pressed && styles.pressed]}>
                  <Text style={styles.cancelCallText}>Cancel</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => void openEmergencyDialer()} style={({ pressed }) => [styles.confirmCallButton, pressed && styles.pressed]}>
                  <Ionicons name="call" size={16} color={C.onSolid} />
                  <Text style={styles.confirmCallText}>Open phone dialer</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => { setEmergencyCallError(""); setShowCallConfirmation(true); }}
              style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
            >
              <Ionicons name="call-outline" size={18} color={C.onSolid} />
              <Text style={styles.callButtonText}>Call emergency number 112</Text>
              <Ionicons name="arrow-forward" size={17} color={C.onSolid} />
            </Pressable>
          )}
          {emergencyCallError ? <Text style={styles.callError}>{emergencyCallError}</Text> : null}
          <Text style={styles.emergencyFootnote}>
            RoadNexus does not dispatch emergency services. The call is placed through your phone dialer after confirmation.
          </Text>
        </View>

        <View style={styles.criticalNotice}>
          <Ionicons name="shield-checkmark-outline" size={21} color={C.cyan} />
          <View style={styles.criticalNoticeCopy}>
            <Text style={styles.criticalNoticeTitle}>Know what this request does</Text>
            <Text style={styles.criticalNoticeText}>
              Requests are saved to your signed-in account. They do not alert responders, confirm acceptance or dispatch assistance.
            </Text>
          </View>
        </View>

        <View style={styles.contactsSection}>
          <View style={styles.sectionTopLine}>
            <View style={styles.sectionLead}>
              <Text style={styles.sectionTitle}>Trusted emergency contacts</Text>
              <Text style={styles.contactSubtitle}>Phone numbers saved in your RoadNexus profile</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={styles.manageLink}>
              <Text style={styles.manageLinkText}>Manage</Text>
              <Ionicons name="chevron-forward" size={13} color={C.cyan} />
            </Pressable>
          </View>
          {profileLoading ? (
            <View style={styles.noContactsCard}>
              <ActivityIndicator color={C.cyan} />
              <View style={styles.noContactsCopy}><Text style={styles.noContactsText}>Loading trusted contacts…</Text></View>
            </View>
          ) : profileError ? (
            <Pressable accessibilityRole="button" onPress={refreshProfile} style={({ pressed }) => [styles.noContactsCard, pressed && styles.pressed]}>
              <Ionicons name="cloud-offline-outline" size={22} color={C.orange} />
              <View style={styles.noContactsCopy}>
                <Text style={styles.noContactsTitle}>Couldn&apos;t load trusted contacts</Text>
                <Text style={styles.noContactsText}>Tap to retry, or manage your contacts in your profile.</Text>
              </View>
              <Ionicons name="refresh-outline" size={17} color={C.cyan} />
            </Pressable>
          ) : trustedContacts.length ? (
            <View style={styles.contactCard}>
              {trustedContacts.map((contact, index) => (
                <View key={`${contact.phone}-${index}`} style={styles.contactRow}>
                  <View style={styles.contactAvatar}>
                    <Ionicons name="person-outline" size={17} color={C.cyan} />
                  </View>
                  <View style={styles.contactCopy}>
                    <Text style={styles.contactName} numberOfLines={1}>{contact.name}</Text>
                    <Text style={styles.contactPhone}>{displayPhone(contact.phone)}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Prepare a call to ${contact.name}`}
                    onPress={() => { setPendingContact(contact); setContactCallError(""); }}
                    style={({ pressed }) => [styles.contactCallButton, pressed && styles.pressed]}
                  >
                    <Ionicons name="call-outline" size={15} color={C.cyan} />
                    <Text style={styles.contactCallText}>Call</Text>
                  </Pressable>
                </View>
              ))}
              {contactCallError ? <Text style={styles.inlineError}>{contactCallError}</Text> : null}
              {pendingContact ? (
                <View style={styles.contactConfirm}>
                  <Text style={styles.contactConfirmText}>Open the phone dialer for {pendingContact.name}?</Text>
                  <View style={styles.confirmationActions}>
                    <Pressable accessibilityRole="button" onPress={() => setPendingContact(null)} style={({ pressed }) => [styles.cancelCallButton, pressed && styles.pressed]}>
                      <Text style={styles.cancelCallText}>Cancel</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => void openContactDialer()} style={({ pressed }) => [styles.confirmCallButton, pressed && styles.pressed]}>
                      <Ionicons name="call" size={15} color={C.onSolid} />
                      <Text style={styles.confirmCallText}>Continue</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={({ pressed }) => [styles.noContactsCard, pressed && styles.pressed]}>
              <Ionicons name="people-outline" size={22} color={C.textSecondary} />
              <View style={styles.noContactsCopy}>
                <Text style={styles.noContactsTitle}>No phone contacts available</Text>
                <Text style={styles.noContactsText}>Add a trusted contact to your profile for quick dial access.</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={C.cyan} />
            </Pressable>
          )}
          <Text style={styles.contactFootnote}>Calling a saved contact opens your dialer. RoadNexus does not call or message contacts automatically.</Text>
        </View>

        {receipt ? (
          <View style={styles.successCard}>
            <View style={styles.successHeader}>
              <View style={styles.successIcon}><Ionicons name="checkmark-circle" size={25} color={C.green} /></View>
              <View style={styles.successHeadingWrap}>
                <Text style={styles.successTitle}>Request saved to your account</Text>
                <Text style={styles.successSubtitle}>Your request is recorded in RoadNexus activity.</Text>
              </View>
            </View>
            <View style={styles.previewDivider} />
            <PreviewRow label="Reference" value={`#${receipt.id}`} />
            <PreviewRow label="Assistance" value={receipt.category} />
            <PreviewRow label="Location" value={receipt.location} />
            <PreviewRow label="Saved at" value={formatTimestamp(receipt.requestedAt)} />
            {receipt.description ? (
              <View style={styles.previewDescription}>
                <Text style={styles.previewLabel}>DETAILS</Text>
                <Text style={styles.previewDescriptionText}>{receipt.description}</Text>
              </View>
            ) : null}
            <View style={styles.privateOnlyNotice}>
              <Ionicons name="information-circle-outline" size={18} color={C.orange} />
              <Text style={styles.privateOnlyText}>Saved for your account history only. No responder has been notified and no assistance has been dispatched.</Text>
            </View>
            <SharePrivacyCard value={shareOptions} onChange={setShareOptions} />
            <Pressable accessibilityRole="button" onPress={() => void shareAssistanceBrief(receipt)} style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}>
              <Ionicons name="share-social-outline" size={18} color={C.cyan} />
              <Text style={styles.shareButtonText}>Share request details</Text>
            </Pressable>
            {shareError ? <Text style={styles.inlineError}>{shareError}</Text> : null}
            <Pressable accessibilityRole="button" onPress={resetForm} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
              <Ionicons name="add-circle-outline" size={19} color={C.cyan} />
              <Text style={styles.secondaryButtonText}>Create another request</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <SectionHeading number="01" title="Choose assistance" subtitle="Select the category that best describes your situation." />
            <View style={styles.optionList}>
              {HELP_CATEGORIES.map(option => {
                const selected = selectedCategory === option.id;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => { setSelectedCategory(option.id); setSelectedDetails([]); setValidationMessage(""); }}
                    style={({ pressed }) => [styles.optionCard, selected && styles.optionCardSelected, pressed && styles.pressed]}
                  >
                    <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
                      <Ionicons name={option.icon} size={22} color={selected ? C.cyan : C.textSecondary} />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionSubtitle}>{option.description}</Text>
                    </View>
                    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                      {selected ? <Ionicons name="checkmark" size={12} color={C.background} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {selectedGuidance ? (
              <View style={styles.guidanceCard}>
                <View style={styles.guidanceHeader}>
                  <View style={styles.guidanceIcon}><Ionicons name={selectedGuidance.icon} size={18} color={C.cyan} /></View>
                  <View style={styles.guidanceCopy}>
                    <Text style={styles.guidanceTitle}>{selectedGuidance.title}</Text>
                    <Text style={styles.guidanceText}>{selectedGuidance.message}</Text>
                  </View>
                </View>
                <Text style={styles.quickDetailsLabel}>QUICK DETAILS · OPTIONAL</Text>
                <View style={styles.quickDetailWrap}>
                  {selectedGuidance.prompts.map(prompt => {
                    const active = selectedDetails.includes(prompt);
                    return (
                      <Pressable
                        key={prompt}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setSelectedDetails(current => active ? current.filter(item => item !== prompt) : [...current, prompt])}
                        style={({ pressed }) => [styles.quickDetailChip, active && styles.quickDetailChipActive, pressed && styles.pressed]}
                      >
                        {active ? <Ionicons name="checkmark" size={12} color={C.cyan} /> : null}
                        <Text style={[styles.quickDetailText, active && styles.quickDetailTextActive]}>{prompt}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.guidanceFootnote}>These selections are added to the request description so they remain compatible with the current backend.</Text>
              </View>
            ) : null}

            <SectionHeading number="02" title="Add useful details" subtitle="Share only what you can safely confirm. You can keep this brief." />
            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>SITUATION DESCRIPTION</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What happened? Is anyone injured? What support is needed?"
                placeholderTextColor={C.textSecondary}
                style={[styles.textInput, styles.descriptionInput]}
                multiline
                maxLength={1000}
                textAlignVertical="top"
                accessibilityLabel="Situation description"
              />
              <Text style={styles.characterCount}>{description.length}/1000</Text>
              <View style={styles.inputDivider} />
              <Text style={styles.inputLabel}>LANDMARK OR ROAD NAME</Text>
              <TextInput
                value={landmark}
                onChangeText={setLandmark}
                placeholder="e.g. NH-48 near the next exit or a recognisable junction"
                placeholderTextColor={C.textSecondary}
                style={styles.textInput}
                maxLength={120}
                returnKeyType="done"
                accessibilityLabel="Landmark or road name"
              />
              <View style={styles.fieldHint}>
                <Ionicons name="information-circle-outline" size={15} color={C.textSecondary} />
                <Text style={styles.fieldHintText}>The landmark and selected quick details are included in the request description. GPS coordinates are sent separately.</Text>
              </View>
            </View>

            <SectionHeading number="03" title="Confirm your location" subtitle="A recent GPS position is required to save an assistance request." />
            <LocationCard
              location={point}
              onLocationChange={value => { setPoint(value); setValidationMessage(""); }}
              onCaptureMetadataChange={metadata => {
                setPointCapturedAt(metadata.capturedAt);
                setPointAccuracy(metadata.accuracyMeters);
                setValidationMessage("");
              }}
            />
            {pointCapturedAt ? (
              <View style={styles.locationFreshness}>
                <Ionicons name="time-outline" size={15} color={C.green} />
                <Text style={styles.locationFreshnessText}>GPS captured at {new Date(pointCapturedAt).toLocaleTimeString()}</Text>
                {pointAccuracy !== null ? <Text style={styles.locationFreshnessText}>Approx. ±{Math.round(pointAccuracy)} m</Text> : null}
                <Text style={styles.locationFreshnessHint}>Refresh if you have moved.</Text>
              </View>
            ) : null}

            {validationMessage ? (
              <View style={styles.validationNotice} accessibilityRole="alert">
                <Ionicons name="alert-circle-outline" size={17} color={C.red} />
                <Text style={styles.validationText}>{validationMessage}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={() => void submitRequest()}
              style={({ pressed }) => [styles.submitButton, (pressed || isSaving) && styles.pressed, isSaving && styles.submitButtonDisabled]}
            >
              {isSaving ? <ActivityIndicator color={C.text} /> : <Ionicons name="hand-left-outline" size={20} color={C.text} />}
              <Text style={styles.submitButtonText}>{isSaving ? "Saving request…" : "Save assistance request"}</Text>
              {!isSaving ? <Ionicons name="arrow-forward" size={19} color={C.text} /> : null}
            </Pressable>
            <Text style={styles.submitFootnote}>Saving creates a private account activity record. It does not contact emergency services or roadside providers.</Text>
            <SharePrivacyCard value={shareOptions} onChange={setShareOptions} />
            <Pressable accessibilityRole="button" onPress={() => void shareAssistanceBrief()} style={({ pressed }) => [styles.shareButton, styles.shareBeforeSave, pressed && styles.pressed]}>
              <Ionicons name="share-social-outline" size={18} color={C.cyan} />
              <Text style={styles.shareButtonText}>Share my current situation manually</Text>
            </Pressable>
            {shareError ? <Text style={styles.inlineError}>{shareError}</Text> : null}
          </>
        )}

        <View style={styles.historyHeader}>
          <View style={styles.historyHeadingCopy}>
            <Text style={styles.historyTitle}>Recent help requests</Text>
            <Text style={styles.historySubtitle}>Your latest requests saved to this account</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh help request history"
            disabled={historyLoading}
            onPress={refreshHistory}
            style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed, historyLoading && styles.disabled]}
          >
            {historyLoading ? <ActivityIndicator color={C.cyan} size="small" /> : <Ionicons name="refresh-outline" size={19} color={C.cyan} />}
          </Pressable>
        </View>

        {historyError ? (
          <Pressable onPress={refreshHistory} style={styles.historyStateCard}>
            <Ionicons name="cloud-offline-outline" size={22} color={C.orange} />
            <View style={styles.historyStateCopy}>
              <Text style={styles.historyStateTitle}>Couldn&apos;t load request history</Text>
              <Text style={styles.historyStateText}>Tap to retry. Your assistance form remains available above.</Text>
            </View>
          </Pressable>
        ) : !history ? (
          <View style={styles.historyStateCard}>
            <ActivityIndicator color={C.cyan} />
            <Text style={styles.historyStateText}>Loading your recent requests…</Text>
          </View>
        ) : history.length === 0 ? (
          <View style={[styles.historyStateCard, styles.historyEmptyCard]}>
            <View style={styles.historyEmptyIcon}><Ionicons name="file-tray-outline" size={23} color={C.textSecondary} /></View>
            <Text style={[styles.historyStateTitle, styles.historyEmptyText]}>No saved help requests yet</Text>
            <Text style={[styles.historyStateText, styles.historyEmptyText]}>Requests you submit will appear here.</Text>
          </View>
        ) : (
          <View style={styles.historyContainer}>
            <View style={styles.historyTools}>
              <View style={styles.historySearchBox}>
                <Ionicons name="search-outline" size={17} color={C.textSecondary} />
                <TextInput
                  value={historySearch}
                  onChangeText={setHistorySearch}
                  placeholder="Search requests or reference ID"
                  placeholderTextColor={C.textSecondary}
                  style={styles.historySearchInput}
                  returnKeyType="search"
                  accessibilityLabel="Search help requests"
                />
                {historySearch ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setHistorySearch("")}><Ionicons name="close-circle" size={17} color={C.textSecondary} /></Pressable> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {HISTORY_FILTERS.map(filter => {
                  const active = historyFilter === filter.id;
                  return (
                    <Pressable key={filter.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setHistoryFilter(filter.id)} style={[styles.filterChip, active && styles.filterChipActive]}>
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{filter.label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            {filteredHistory.length ? (
              <View style={styles.historyList}>
                {filteredHistory.map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`View help request ${item.title}, reference ${item.id}`}
                    accessibilityHint="Opens the saved request details and location actions"
                    onPress={() => setSelectedHistoryItem(item)}
                    style={({ pressed }) => [styles.historyItem, pressed && styles.pressed]}
                  >
                    <View style={styles.historyItemIcon}><Ionicons name="hand-left-outline" size={18} color={C.cyan} /></View>
                    <View style={styles.historyItemCopy}>
                      <View style={styles.historyItemTitleRow}>
                        <Text style={styles.historyItemTitle} numberOfLines={1}>{item.title}</Text>
                        <Text style={styles.historyReference}>#{item.id}</Text>
                      </View>
                      <Text style={styles.historyItemDescription} numberOfLines={2}>{item.description || "No additional details provided."}</Text>
                      <Text style={styles.historyItemDate}>{formatTimestamp(item.created)}</Text>
                    </View>
                    <View style={styles.savedBadge}><View style={styles.savedDot} /><Text style={styles.savedBadgeText}>SAVED</Text></View>
                    <Ionicons name="chevron-forward" size={16} color={C.textSecondary} />
                  </Pressable>
                ))}
                <Text style={styles.historyFootnote}>Showing {filteredHistory.length} of up to 20 recent account requests. Select a request for details.</Text>
              </View>
            ) : (
              <View style={[styles.historyStateCard, styles.historyEmptyCard]}>
                <View style={styles.historyEmptyIcon}><Ionicons name="search-outline" size={22} color={C.textSecondary} /></View>
                <Text style={[styles.historyStateTitle, styles.historyEmptyText]}>No matching requests</Text>
                <Text style={[styles.historyStateText, styles.historyEmptyText]}>Try another search term or category filter.</Text>
              </View>
            )}
          </View>
        )}

        <HelpRequestDetailModal
          request={selectedHistoryItem}
          onClose={() => setSelectedHistoryItem(null)}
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

function SectionHeading({ number, title, subtitle }: { number: string; title: string; subtitle: string }) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{number}</Text></View>
      <View style={styles.sectionHeadingCopy}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.previewRow}>
      <Text style={styles.previewRowLabel}>{label}</Text>
      <Text style={styles.previewRowValue}>{value}</Text>
    </View>
  );
}

const useStyles = themedStyles(C => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 38 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIcon: { width: 54, height: 54, borderRadius: 17, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  headerTextWrap: { flex: 1, minWidth: 0 },
  eyebrow: { color: C.cyan, fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  pageTitle: { color: C.text, fontSize: 27, fontWeight: "900", marginTop: 3 },
  accountBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.tint, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  accountDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.cyan },
  accountBadgeText: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  pageSubtitle: { color: C.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 18, marginBottom: 18 },
  emergencyCard: { backgroundColor: C.dangerSurface, borderColor: C.border, borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 15 },
  emergencyTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  emergencyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#7F2938", alignItems: "center", justifyContent: "center" },
  emergencyCopy: { flex: 1, minWidth: 0 },
  emergencyEyebrow: { color: C.red, fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  emergencyTitle: { color: C.text, fontSize: 15, fontWeight: "800", marginTop: 3 },
  emergencyNumber: { color: C.red, fontSize: 29, lineHeight: 34, fontWeight: "900", marginTop: 2 },
  emergencyDescription: { color: C.red, fontSize: 11, lineHeight: 17, marginTop: 3 },
  callButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: "#B83245", borderRadius: 13, marginTop: 15, paddingHorizontal: 12 },
  callButtonText: { color: C.onSolid, fontSize: 13, fontWeight: "800", flex: 1, textAlign: "center" },
  callConfirmation: { backgroundColor: C.background, borderRadius: 13, padding: 12, marginTop: 14 },
  callConfirmationText: { color: C.text, fontSize: 11, lineHeight: 17 },
  confirmationActions: { flexDirection: "row", gap: 9, marginTop: 12 },
  cancelCallButton: { minHeight: 42, flex: 1, borderWidth: 1, borderColor: C.red, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cancelCallText: { color: C.text, fontSize: 11, fontWeight: "800" },
  confirmCallButton: { minHeight: 42, flex: 1.5, flexDirection: "row", gap: 7, backgroundColor: "#B83245", borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  confirmCallText: { color: C.onSolid, fontSize: 11, fontWeight: "800" },
  emergencyFootnote: { color: C.red, fontSize: 9, lineHeight: 14, marginTop: 11 },
  callError: { color: C.red, fontSize: 10, lineHeight: 15, marginTop: 9 },
  criticalNotice: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: C.tint, borderColor: C.border, borderWidth: 1, borderRadius: 15, padding: 14, marginBottom: 24 },
  criticalNoticeCopy: { flex: 1, gap: 4 },
  criticalNoticeTitle: { color: C.text, fontSize: 12, fontWeight: "800" },
  criticalNoticeText: { color: C.textSecondary, fontSize: 10, lineHeight: 16 },
  contactsSection: { marginBottom: 25 },
  sectionTopLine: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 11 },
  sectionLead: { flex: 1, gap: 4 },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: "900" },
  contactSubtitle: { color: C.textSecondary, fontSize: 11, lineHeight: 16 },
  manageLink: { flexDirection: "row", alignItems: "center", gap: 3, paddingVertical: 7, paddingLeft: 8 },
  manageLinkText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  contactCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 13 },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  contactAvatar: { width: 37, height: 37, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  contactCopy: { flex: 1, minWidth: 0, gap: 3 },
  contactName: { color: C.text, fontSize: 12, fontWeight: "800" },
  contactPhone: { color: C.textSecondary, fontSize: 10 },
  contactCallButton: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 5, borderColor: C.border, borderWidth: 1, borderRadius: 10, backgroundColor: C.tint, paddingHorizontal: 10 },
  contactCallText: { color: C.cyan, fontSize: 10, fontWeight: "800" },
  contactConfirm: { paddingVertical: 12, gap: 2 },
  contactConfirmText: { color: C.text, fontSize: 11, fontWeight: "700" },
  noContactsCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 15, borderRadius: 15, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  noContactsCopy: { flex: 1, gap: 4 },
  noContactsTitle: { color: C.text, fontSize: 12, fontWeight: "800" },
  noContactsText: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  contactFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, marginTop: 8 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 5, marginBottom: 15 },
  stepNumber: { width: 43, height: 43, borderRadius: 13, backgroundColor: C.tint, borderColor: C.border, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  stepNumberText: { color: C.cyan, fontSize: 14, fontWeight: "900" },
  sectionHeadingCopy: { flex: 1, gap: 3 },
  sectionSubtitle: { color: C.textSecondary, fontSize: 11, marginTop: 4, lineHeight: 16 },
  optionList: { gap: 10, marginBottom: 16 },
  optionCard: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 12 },
  optionCardSelected: { borderColor: C.cyan, backgroundColor: C.tint },
  optionIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  optionIconSelected: { backgroundColor: C.tint },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  optionTitleSelected: { color: C.cyan },
  optionSubtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  radioOuterSelected: { borderColor: C.cyan, backgroundColor: C.cyan },
  guidanceCard: { backgroundColor: C.tint, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 22 },
  guidanceHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  guidanceIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" },
  guidanceCopy: { flex: 1, gap: 4 },
  guidanceTitle: { color: C.text, fontSize: 12, fontWeight: "900" },
  guidanceText: { color: C.textSecondary, fontSize: 10, lineHeight: 16 },
  quickDetailsLabel: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.8, marginTop: 14, marginBottom: 8 },
  quickDetailWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  quickDetailChip: { minHeight: 31, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 10, paddingVertical: 6 },
  quickDetailChipActive: { borderColor: C.cyan, backgroundColor: C.tint },
  quickDetailText: { color: C.textSecondary, fontSize: 9, fontWeight: "700" },
  quickDetailTextActive: { color: C.cyan },
  guidanceFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, marginTop: 10 },
  inputCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 18, padding: 15, marginBottom: 17 },
  inputLabel: { color: C.cyan, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  textInput: { color: C.text, backgroundColor: C.background, borderColor: C.border, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, fontSize: 13, marginTop: 10 },
  descriptionInput: { minHeight: 108, lineHeight: 19 },
  characterCount: { color: C.textSecondary, fontSize: 10, textAlign: "right", marginTop: 6 },
  inputDivider: { height: 1, backgroundColor: C.border, marginVertical: 17 },
  fieldHint: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 11 },
  fieldHintText: { flex: 1, color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  locationFreshness: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingHorizontal: 4, marginTop: 9, marginBottom: 4 },
  locationFreshnessText: { color: C.green, fontSize: 10, fontWeight: "700" },
  locationFreshnessHint: { color: C.textSecondary, fontSize: 9 },
  validationNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 11, borderRadius: 10, backgroundColor: C.dangerSurface, marginTop: 13, marginBottom: 13 },
  validationText: { color: C.red, fontSize: 11, flex: 1, lineHeight: 16 },
  submitButton: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: C.primary, borderRadius: 15, paddingHorizontal: 17, marginTop: 16 },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: C.text, fontSize: 14, fontWeight: "900", flex: 1, textAlign: "center" },
  submitFootnote: { color: C.textSecondary, fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 12, paddingHorizontal: 8 },
  shareButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderColor: C.border, borderWidth: 1, backgroundColor: C.tint, borderRadius: 12, paddingHorizontal: 12, marginTop: 12 },
  shareBeforeSave: { marginTop: 14 },
  shareButtonText: { color: C.cyan, fontSize: 11, fontWeight: "800" },
  inlineError: { color: C.red, fontSize: 10, lineHeight: 15, marginTop: 8, textAlign: "center" },
  successCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 19, padding: 16, marginTop: 4 },
  successHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  successIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.successSurface, alignItems: "center", justifyContent: "center" },
  successHeadingWrap: { flex: 1 },
  successTitle: { color: C.text, fontSize: 16, fontWeight: "900" },
  successSubtitle: { color: C.textSecondary, fontSize: 11, marginTop: 4, lineHeight: 16 },
  previewDivider: { height: 1, backgroundColor: C.border, marginVertical: 15 },
  previewRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 8 },
  previewRowLabel: { color: C.textSecondary, fontSize: 11, fontWeight: "700" },
  previewRowValue: { color: C.text, fontSize: 11, fontWeight: "700", flex: 1, textAlign: "right" },
  previewDescription: { backgroundColor: C.background, borderRadius: 12, padding: 12, marginTop: 10 },
  previewLabel: { color: C.textSecondary, fontSize: 10, fontWeight: "900", marginBottom: 7 },
  previewDescriptionText: { color: C.text, fontSize: 12, lineHeight: 19 },
  privateOnlyNotice: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: C.successSurface, borderRadius: 12, padding: 12, marginTop: 15 },
  privateOnlyText: { color: C.text, fontSize: 10, lineHeight: 16, flex: 1 },
  secondaryButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderColor: C.border, borderWidth: 1, borderRadius: 13, marginTop: 12 },
  secondaryButtonText: { color: C.cyan, fontSize: 13, fontWeight: "800" },
  historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 31, marginBottom: 13 },
  historyHeadingCopy: { flex: 1, gap: 4 },
  historyTitle: { color: C.text, fontSize: 17, fontWeight: "900" },
  historySubtitle: { color: C.textSecondary, fontSize: 11, lineHeight: 16 },
  refreshButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.5 },
  historyStateCard: { minHeight: 112, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, padding: 17, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyEmptyCard: { flexDirection: "column", alignItems: "center", justifyContent: "center", paddingHorizontal: 22, paddingVertical: 24 },
  historyStateCopy: { flex: 1, gap: 5, minWidth: 0 },
  historyStateTitle: { color: C.text, fontSize: 13, fontWeight: "800", textAlign: "center" },
  historyStateText: { color: C.textSecondary, fontSize: 11, lineHeight: 17, textAlign: "center" },
  historyEmptyText: { width: "100%", flexShrink: 1 },
  historyEmptyIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyContainer: { gap: 10 },
  historyTools: { gap: 10 },
  historySearchBox: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.surface, paddingHorizontal: 12 },
  historySearchInput: { flex: 1, minWidth: 0, color: C.text, fontSize: 11, paddingVertical: 8 },
  filterRow: { gap: 7, paddingRight: 10 },
  filterChip: { minHeight: 31, justifyContent: "center", borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 12 },
  filterChipActive: { borderColor: C.cyan, backgroundColor: C.tint },
  filterChipText: { color: C.textSecondary, fontSize: 9, fontWeight: "800" },
  filterChipTextActive: { color: C.cyan },
  historyList: { paddingHorizontal: 13, paddingVertical: 4, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyItem: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  historyItemIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyItemCopy: { flex: 1, minWidth: 0, gap: 4 },
  historyItemTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  historyItemTitle: { color: C.text, fontSize: 12, fontWeight: "800", flex: 1 },
  historyReference: { color: C.cyan, fontSize: 9, fontWeight: "800" },
  historyItemDescription: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  historyItemDate: { color: C.textSecondary, fontSize: 9, marginTop: 2 },
  savedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: C.tint },
  savedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan },
  savedBadgeText: { color: C.cyan, fontSize: 8, fontWeight: "900" },
  historyFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, paddingVertical: 11 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  footer: { height: 22 },
}));
