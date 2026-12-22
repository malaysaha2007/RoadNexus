import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS as C } from "@/constants/colors";
import { HELP_CATEGORIES } from "@/constants/helpData";
import type { HelpCategoryId } from "@/types/help";
import type { ReportLocation } from "@/types/report";
import LocationCard from "@/components/report/LocationCard";
import { api, useRecord } from "@/services/api";
import HelpRequestDetailModal from "@/components/help/HelpRequestDetailModal";

type HelpReceipt = {
  id: number;
  category: string;
  description: string;
  location: string;
  requestedAt: string;
};

type HelpHistoryItem = {
  id: number;
  title: string;
  description: string;
  created: string;
  latitude: number;
  longitude: number;
};

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export default function HelpScreen() {
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | null>(null);
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const [validationMessage, setValidationMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [point, setPoint] = useState<ReportLocation | null>(null);
  const [receipt, setReceipt] = useState<HelpReceipt | null>(null);
  const [showCallConfirmation, setShowCallConfirmation] = useState(false);
  const [callError, setCallError] = useState("");
  const { data: history, error: historyError, retry: refreshHistory } =
    useRecord<HelpHistoryItem[]>("/help/history");
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HelpHistoryItem | null>(null);

  const submitRequest = async () => {
    if (isSaving) return;
    if (!selectedCategory) {
      setValidationMessage("Select the type of assistance you need.");
      return;
    }
    if (!point) {
      setValidationMessage("Capture your current GPS location before saving the request.");
      return;
    }

    const details = [
      description.trim(),
      landmark.trim() ? `Landmark · ${landmark.trim()}` : "",
    ].filter(Boolean).join("\n");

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
        description: description.trim(),
        location: landmark.trim() || `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`,
        requestedAt: new Date().toISOString(),
      });
      refreshHistory();
    } catch (error) {
      setValidationMessage(error instanceof Error ? error.message : "Could not save the assistance request. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const openEmergencyDialer = async () => {
    setCallError("");
    try {
      await Linking.openURL("tel:112");
      setShowCallConfirmation(false);
    } catch {
      setCallError("Your phone dialer could not be opened. Use your phone to call 112 directly if this is an emergency.");
      setShowCallConfirmation(false);
    }
  };

  const resetForm = () => {
    setSelectedCategory(null);
    setDescription("");
    setLandmark("");
    setValidationMessage("");
    setPoint(null);
    setReceipt(null);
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
            <Ionicons name="hand-left-outline" size={26} color={C.white} />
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
          Choose the support you need. For an immediate emergency in India, call 112.
        </Text>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyTopRow}>
            <View style={styles.emergencyIcon}>
              <Ionicons name="call-outline" size={23} color={C.white} />
            </View>
            <View style={styles.emergencyCopy}>
              <Text style={styles.emergencyTitle}>Emergency helpline</Text>
              <Text style={styles.emergencyNumber}>112</Text>
              <Text style={styles.emergencyDescription}>
                India&apos;s unified emergency number for police, fire and medical assistance.
              </Text>
            </View>
          </View>

          {showCallConfirmation ? (
            <View style={styles.callConfirmation}>
              <Text style={styles.callConfirmationText}>
                This opens your phone dialer for a real call to 112. Continue only for an actual emergency.
              </Text>
              <View style={styles.confirmationActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowCallConfirmation(false)}
                  style={({ pressed }) => [styles.cancelCallButton, pressed && styles.pressed]}
                >
                  <Text style={styles.cancelCallText}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void openEmergencyDialer()}
                  style={({ pressed }) => [styles.confirmCallButton, pressed && styles.pressed]}
                >
                  <Ionicons name="call" size={16} color={C.white} />
                  <Text style={styles.confirmCallText}>Open phone dialer</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setCallError("");
                setShowCallConfirmation(true);
              }}
              style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
            >
              <Ionicons name="call-outline" size={18} color={C.white} />
              <Text style={styles.callButtonText}>Call emergency number 112</Text>
              <Ionicons name="arrow-forward" size={17} color={C.white} />
            </Pressable>
          )}
          {callError ? <Text style={styles.callError}>{callError}</Text> : null}
          <Text style={styles.emergencyFootnote}>
            RoadNexus does not dispatch emergency services. The call is placed through your phone dialer after confirmation.
          </Text>
        </View>

        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={21} color={C.cyan} />
          <Text style={styles.infoBannerText}>
            Assistance requests are saved to your signed-in account. They do not notify responders or confirm that help has been dispatched.
          </Text>
        </View>

        {receipt ? (
          <View style={styles.successCard}>
            <View style={styles.successHeader}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-circle" size={25} color={C.green} />
              </View>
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
              <Text style={styles.privateOnlyText}>
                Saved for your account history only. No responder has been notified and no assistance has been dispatched.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={resetForm}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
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
                    onPress={() => {
                      setSelectedCategory(option.id);
                      setValidationMessage("");
                    }}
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

            <SectionHeading number="02" title="Add useful details" subtitle="A short description can help explain what support is needed." />
            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>SITUATION DESCRIPTION</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What happened? Is anyone injured? What support is needed?"
                placeholderTextColor="#71839C"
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
                placeholder="e.g. Tonk Road near a major crossing"
                placeholderTextColor="#71839C"
                style={styles.textInput}
                maxLength={120}
                returnKeyType="done"
                accessibilityLabel="Landmark or road name"
              />
              <View style={styles.fieldHint}>
                <Ionicons name="information-circle-outline" size={15} color={C.textSecondary} />
                <Text style={styles.fieldHintText}>The landmark is included in the request description. GPS coordinates are sent separately.</Text>
              </View>
            </View>

            <SectionHeading number="03" title="Confirm your location" subtitle="A current GPS position is required to save an assistance request." />
            <LocationCard location={point} onLocationChange={setPoint} />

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
              {isSaving ? <ActivityIndicator color={C.white} /> : <Ionicons name="hand-left-outline" size={20} color={C.white} />}
              <Text style={styles.submitButtonText}>{isSaving ? "Saving request…" : "Save assistance request"}</Text>
              {!isSaving ? <Ionicons name="arrow-forward" size={19} color={C.white} /> : null}
            </Pressable>
            <Text style={styles.submitFootnote}>
              Saving creates an account activity record. It does not contact emergency services or roadside providers.
            </Text>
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
            onPress={refreshHistory}
            style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}
          >
            <Ionicons name="refresh-outline" size={19} color={C.cyan} />
          </Pressable>
        </View>

        {historyError ? (
          <Pressable onPress={refreshHistory} style={styles.historyStateCard}>
            <Ionicons name="cloud-offline-outline" size={22} color={C.orange} />
            <View style={styles.historyStateCopy}>
              <Text style={styles.historyStateTitle}>Couldn&apos;t load request history</Text>
              <Text style={styles.historyStateText}>Tap to try again. Your request form is still available above.</Text>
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
          <View style={styles.historyList}>
            {history.slice(0, 5).map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`View help request ${item.title}, reference ${item.id}`}
                accessibilityHint="Opens the saved request details"
                onPress={() => setSelectedHistoryItem(item)}
                style={({ pressed }) => [styles.historyItem, pressed && styles.pressed]}
              >
                <View style={styles.historyItemIcon}>
                  <Ionicons name="hand-left-outline" size={18} color={C.cyan} />
                </View>
                <View style={styles.historyItemCopy}>
                  <Text style={styles.historyItemTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.historyItemDescription} numberOfLines={2}>{item.description || "No additional details provided."}</Text>
                  <Text style={styles.historyItemDate}>{formatTimestamp(item.created)}</Text>
                </View>
                <View style={styles.savedBadge}>
                  <View style={styles.savedDot} />
                  <Text style={styles.savedBadgeText}>SAVED</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={C.textSecondary} />
              </Pressable>
            ))}
            <Text style={styles.historyFootnote}>Showing up to five of the latest 20 account requests returned by the backend.</Text>
          </View>
        )}

        <HelpRequestDetailModal
          request={selectedHistoryItem}
          onClose={() => setSelectedHistoryItem(null)}
        />

        <View style={styles.footer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SectionHeading({ number, title, subtitle }: { number: string; title: string; subtitle: string }) {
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
  return (
    <View style={styles.previewRow}>
      <Text style={styles.previewRowLabel}>{label}</Text>
      <Text style={styles.previewRowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 34 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIcon: { width: 54, height: 54, borderRadius: 17, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  headerTextWrap: { flex: 1 },
  eyebrow: { color: C.cyan, fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  pageTitle: { color: C.white, fontSize: 27, fontWeight: "900", marginTop: 3 },
  accountBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#103447", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  accountDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.cyan },
  accountBadgeText: { color: C.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  pageSubtitle: { color: C.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 18, marginBottom: 18 },
  emergencyCard: { backgroundColor: "#321D27", borderColor: "#74404A", borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 16 },
  emergencyTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  emergencyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#7F2938", alignItems: "center", justifyContent: "center" },
  emergencyCopy: { flex: 1 },
  emergencyTitle: { color: C.white, fontSize: 15, fontWeight: "800" },
  emergencyNumber: { color: "#FCA5A5", fontSize: 27, lineHeight: 32, fontWeight: "900", marginTop: 2 },
  emergencyDescription: { color: "#E7BCC1", fontSize: 11, lineHeight: 17, marginTop: 3 },
  callButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: "#B83245", borderRadius: 13, marginTop: 15, paddingHorizontal: 12 },
  callButtonText: { color: C.white, fontSize: 13, fontWeight: "800", flex: 1, textAlign: "center" },
  callConfirmation: { backgroundColor: "#241820", borderRadius: 13, padding: 12, marginTop: 14 },
  callConfirmationText: { color: "#F3D7DA", fontSize: 11, lineHeight: 17 },
  confirmationActions: { flexDirection: "row", gap: 9, marginTop: 12 },
  cancelCallButton: { minHeight: 42, flex: 1, borderWidth: 1, borderColor: "#9D6570", borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cancelCallText: { color: "#F3D7DA", fontSize: 11, fontWeight: "800" },
  confirmCallButton: { minHeight: 42, flex: 1.5, flexDirection: "row", gap: 7, backgroundColor: "#B83245", borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  confirmCallText: { color: C.white, fontSize: 11, fontWeight: "800" },
  emergencyFootnote: { color: "#D1AAB0", fontSize: 9, lineHeight: 14, marginTop: 11 },
  callError: { color: "#FCA5A5", fontSize: 10, lineHeight: 15, marginTop: 9 },
  infoBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: "#102B3D", borderColor: "#1B5367", borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 25 },
  infoBannerText: { flex: 1, color: "#C2D6E4", fontSize: 11, lineHeight: 18 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 5, marginBottom: 15 },
  stepNumber: { width: 43, height: 43, borderRadius: 13, backgroundColor: "#12364D", borderColor: "#1F5873", borderWidth: 1, alignItems: "center", justifyContent: "center" },
  stepNumberText: { color: C.cyan, fontSize: 14, fontWeight: "900" },
  sectionHeadingCopy: { flex: 1 },
  sectionTitle: { color: C.white, fontSize: 17, fontWeight: "900" },
  sectionSubtitle: { color: C.textSecondary, fontSize: 11, marginTop: 4, lineHeight: 16 },
  optionList: { gap: 10, marginBottom: 27 },
  optionCard: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 12 },
  optionCardSelected: { borderColor: C.cyan, backgroundColor: "#10283D" },
  optionIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  optionIconSelected: { backgroundColor: "#103D50" },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { color: C.white, fontSize: 13, fontWeight: "800" },
  optionTitleSelected: { color: C.cyan },
  optionSubtitle: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: "#60718A", alignItems: "center", justifyContent: "center" },
  radioOuterSelected: { borderColor: C.cyan, backgroundColor: C.cyan },
  inputCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 18, padding: 15, marginBottom: 17 },
  inputLabel: { color: C.cyan, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  textInput: { color: C.white, backgroundColor: C.background, borderColor: C.border, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, fontSize: 13, marginTop: 10 },
  descriptionInput: { minHeight: 108, lineHeight: 19 },
  characterCount: { color: C.textSecondary, fontSize: 10, textAlign: "right", marginTop: 6 },
  inputDivider: { height: 1, backgroundColor: C.border, marginVertical: 17 },
  fieldHint: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 11 },
  fieldHintText: { flex: 1, color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  validationNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 11, borderRadius: 10, backgroundColor: "#3A2028", marginTop: 13, marginBottom: 13 },
  validationText: { color: "#FCA5A5", fontSize: 11, flex: 1, lineHeight: 16 },
  submitButton: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: C.primary, borderRadius: 15, paddingHorizontal: 17, marginTop: 16 },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: C.white, fontSize: 14, fontWeight: "900", flex: 1, textAlign: "center" },
  submitFootnote: { color: C.textSecondary, fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 12, paddingHorizontal: 8 },
  successCard: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 19, padding: 16, marginTop: 4 },
  successHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  successIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "#15372F", alignItems: "center", justifyContent: "center" },
  successHeadingWrap: { flex: 1 },
  successTitle: { color: C.white, fontSize: 16, fontWeight: "900" },
  successSubtitle: { color: C.textSecondary, fontSize: 11, marginTop: 4, lineHeight: 16 },
  previewDivider: { height: 1, backgroundColor: C.border, marginVertical: 15 },
  previewRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 8 },
  previewRowLabel: { color: C.textSecondary, fontSize: 11, fontWeight: "700" },
  previewRowValue: { color: C.white, fontSize: 11, fontWeight: "700", flex: 1, textAlign: "right" },
  previewDescription: { backgroundColor: C.background, borderRadius: 12, padding: 12, marginTop: 10 },
  previewLabel: { color: C.textSecondary, fontSize: 10, fontWeight: "900", marginBottom: 7 },
  previewDescriptionText: { color: C.white, fontSize: 12, lineHeight: 19 },
  privateOnlyNotice: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: "#382D1B", borderRadius: 12, padding: 12, marginTop: 15 },
  privateOnlyText: { color: "#F2D59A", fontSize: 10, lineHeight: 16, flex: 1 },
  secondaryButton: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderColor: C.border, borderWidth: 1, borderRadius: 13, marginTop: 16 },
  secondaryButtonText: { color: C.cyan, fontSize: 13, fontWeight: "800" },
  historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, marginBottom: 13 },
  historyHeadingCopy: { flex: 1, gap: 4 },
  historyTitle: { color: C.white, fontSize: 17, fontWeight: "900" },
  historySubtitle: { color: C.textSecondary, fontSize: 11, lineHeight: 16 },
  refreshButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  historyStateCard: { minHeight: 112, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, padding: 17, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyEmptyCard: { flexDirection: "column", alignItems: "center", justifyContent: "center", paddingHorizontal: 22, paddingVertical: 24 },
  historyStateCopy: { flex: 1, gap: 5, minWidth: 0 },
  historyStateTitle: { color: C.white, fontSize: 13, fontWeight: "800", textAlign: "center" },
  historyStateText: { color: C.textSecondary, fontSize: 11, lineHeight: 17, textAlign: "center" },
  historyEmptyText: { width: "100%", flexShrink: 1 },
  historyEmptyIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyList: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  historyItem: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  historyItemIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surfaceLight, alignItems: "center", justifyContent: "center" },
  historyItemCopy: { flex: 1, gap: 4 },
  historyItemTitle: { color: C.white, fontSize: 12, fontWeight: "800" },
  historyItemDescription: { color: C.textSecondary, fontSize: 10, lineHeight: 15 },
  historyItemDate: { color: C.textSecondary, fontSize: 9, marginTop: 2 },
  savedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8, backgroundColor: "#103447" },
  savedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan },
  savedBadgeText: { color: C.cyan, fontSize: 8, fontWeight: "900" },
  historyFootnote: { color: C.textSecondary, fontSize: 9, lineHeight: 14, paddingVertical: 11 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  footer: { height: 22 },
});
