import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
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
import { COLORS } from "../constants/colors";
import { saveDemoHelpRequest } from "../services/demoHelpStorage";
import type {
  DemoHelpCategory,
  DemoHelpRequest,
} from "../types/demoHelpRequest";

type HelpOption = {
  category: DemoHelpCategory;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const HELP_OPTIONS: HelpOption[] = [
  {
    category: "Roadside assistance",
    subtitle: "Breakdown, flat tyre or vehicle trouble",
    icon: "car-outline",
  },
  {
    category: "Medical assistance",
    subtitle: "Medical help or an injury",
    icon: "medkit-outline",
  },
  {
    category: "Police / personal safety",
    subtitle: "Threat, unsafe situation or security concern",
    icon: "shield-checkmark-outline",
  },
  {
    category: "Fire / smoke",
    subtitle: "Fire, smoke or a related road hazard",
    icon: "flame-outline",
  },
  {
    category: "Other assistance",
    subtitle: "Another kind of support request",
    icon: "help-circle-outline",
  },
];

export default function HelpScreen() {
  const [selectedCategory, setSelectedCategory] = useState<DemoHelpCategory | null>(null);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [validationMessage, setValidationMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [demoRequest, setDemoRequest] = useState<DemoHelpRequest | null>(null);
  const [showCallConfirmation, setShowCallConfirmation] = useState(false);
  const [callError, setCallError] = useState("");

  const submitDemoRequest = async () => {
    if (!selectedCategory) {
      setValidationMessage("Please select the type of assistance you need.");
      return;
    }

    const now = new Date();
    const request: DemoHelpRequest = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
      category: selectedCategory,
      description: description.trim(),
      location: location.trim(),
      requestedAt: now.toISOString(),
    };

    setValidationMessage("");
    setStorageError("");
    setIsSaving(true);

    try {
      await saveDemoHelpRequest(request);
    } catch {
      setStorageError(
        "This request preview could not be saved to local history. It is visible on this screen only.",
      );
    } finally {
      setDemoRequest(request);
      setIsSaving(false);
    }
  };

  const openEmergencyDialer = async () => {
    setCallError("");
    try {
      await Linking.openURL("tel:112");
      setShowCallConfirmation(false);
    } catch {
      setCallError(
        "Your phone dialer could not be opened. Use your phone to call 112 directly if this is an emergency.",
      );
      setShowCallConfirmation(false);
    }
  };

  const resetForm = () => {
    setSelectedCategory(null);
    setDescription("");
    setLocation("");
    setValidationMessage("");
    setStorageError("");
    setDemoRequest(null);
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
            <Ionicons name="hand-left-outline" size={25} color={COLORS.white} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>ROADNEXUS • ASSISTANCE</Text>
            <Text style={styles.pageTitle}>Get Help</Text>
          </View>
          <View style={styles.demoBadge}>
            <View style={styles.demoDot} />
            <Text style={styles.demoBadgeText}>DEMO</Text>
          </View>
        </View>

        <Text style={styles.pageSubtitle}>
          Choose the support you need. For an immediate emergency in India, call 112.
        </Text>

        <View style={styles.emergencyCard}>
          <View style={styles.emergencyTopRow}>
            <View style={styles.emergencyIcon}>
              <Ionicons name="call-outline" size={23} color={COLORS.white} />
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
                This opens your phone dialer to place a real call to 112. Continue only for an actual emergency.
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
                  <Ionicons name="call" size={16} color={COLORS.white} />
                  <Text style={styles.confirmCallText}>Continue to dialer</Text>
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
              <Ionicons name="call-outline" size={18} color={COLORS.white} />
              <Text style={styles.callButtonText}>Call emergency number 112</Text>
              <Ionicons name="arrow-forward" size={17} color={COLORS.white} />
            </Pressable>
          )}

          {callError ? <Text style={styles.callError}>{callError}</Text> : null}
          <Text style={styles.emergencyFootnote}>
            RoadNexus does not dispatch emergency services. The call is placed through your phone dialer after confirmation.
          </Text>
        </View>

        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={21} color={COLORS.cyan} />
          <Text style={styles.infoBannerText}>
            The assistance request below is a local demo preview. It does not notify police, medical teams, roadside providers or other responders.
          </Text>
        </View>

        {demoRequest ? (
          <View style={styles.successCard}>
            <View style={styles.successHeader}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-circle" size={25} color={COLORS.green} />
              </View>
              <View style={styles.successHeadingWrap}>
                <Text style={styles.successTitle}>Demo request prepared</Text>
                <Text style={styles.successSubtitle}>
                  {storageError ? "Session preview only" : "Saved on this device"}
                </Text>
              </View>
            </View>
            {storageError ? (
              <View style={styles.storageErrorNotice}>
                <Ionicons name="alert-circle-outline" size={17} color={COLORS.orange} />
                <Text style={styles.storageErrorText}>{storageError}</Text>
              </View>
            ) : null}
            <View style={styles.previewDivider} />
            <PreviewRow label="Assistance" value={demoRequest.category} />
            <PreviewRow label="Location" value={demoRequest.location || "Not provided"} />
            <PreviewRow
              label="Requested at"
              value={new Date(demoRequest.requestedAt).toLocaleString()}
            />
            {demoRequest.description ? (
              <View style={styles.previewDescription}>
                <Text style={styles.previewLabel}>DETAILS</Text>
                <Text style={styles.previewDescriptionText}>{demoRequest.description}</Text>
              </View>
            ) : null}
            <View style={styles.demoOnlyNotice}>
              <Ionicons name="cloud-offline-outline" size={18} color={COLORS.orange} />
              <Text style={styles.demoOnlyText}>
                This request is stored locally only. No responder has been notified and no help has been dispatched.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={resetForm}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="add-circle-outline" size={19} color={COLORS.cyan} />
              <Text style={styles.secondaryButtonText}>Create another request</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.sectionHeading}>
              <View style={styles.stepNumber}><Text style={styles.stepNumberText}>01</Text></View>
              <View style={styles.sectionHeadingCopy}>
                <Text style={styles.sectionTitle}>What do you need help with?</Text>
                <Text style={styles.sectionSubtitle}>Select one assistance category.</Text>
              </View>
            </View>

            <View style={styles.optionList}>
              {HELP_OPTIONS.map((option) => {
                const selected = selectedCategory === option.category;
                return (
                  <Pressable
                    key={option.category}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setSelectedCategory(option.category);
                      setValidationMessage("");
                    }}
                    style={({ pressed }) => [
                      styles.optionCard,
                      selected && styles.optionCardSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
                      <Ionicons
                        name={option.icon}
                        size={22}
                        color={selected ? COLORS.cyan : COLORS.textSecondary}
                      />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>
                        {option.category}
                      </Text>
                      <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                    </View>
                    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.stepNumber}><Text style={styles.stepNumberText}>02</Text></View>
              <View style={styles.sectionHeadingCopy}>
                <Text style={styles.sectionTitle}>Add useful details</Text>
                <Text style={styles.sectionSubtitle}>Optional details to describe the situation.</Text>
              </View>
            </View>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>DESCRIPTION</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Describe what happened and what support is needed..."
                placeholderTextColor="#71839C"
                style={[styles.textInput, styles.descriptionInput]}
                multiline
                maxLength={300}
                textAlignVertical="top"
              />
              <Text style={styles.characterCount}>{description.length}/300</Text>

              <View style={styles.inputDivider} />

              <Text style={styles.inputLabel}>APPROXIMATE LOCATION OR LANDMARK</Text>
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="e.g. Tonk Road near a major crossing"
                placeholderTextColor="#71839C"
                style={styles.textInput}
                maxLength={120}
                returnKeyType="done"
              />
              <View style={styles.locationNote}>
                <Ionicons name="information-circle-outline" size={16} color={COLORS.textSecondary} />
                <Text style={styles.locationNoteText}>
                  Device GPS and verified location sharing are not connected yet.
                </Text>
              </View>
            </View>

            {validationMessage ? (
              <View style={styles.validationNotice}>
                <Ionicons name="alert-circle-outline" size={17} color={COLORS.red} />
                <Text style={styles.validationText}>{validationMessage}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={() => void submitDemoRequest()}
              style={({ pressed }) => [
                styles.submitButton,
                (pressed || isSaving) && styles.pressed,
                isSaving && styles.submitButtonDisabled,
              ]}
            >
              <Ionicons name="hand-left-outline" size={20} color={COLORS.white} />
              <Text style={styles.submitButtonText}>
                {isSaving ? "Saving preview..." : "Prepare assistance request"}
              </Text>
              {!isSaving ? <Ionicons name="arrow-forward" size={19} color={COLORS.white} /> : null}
            </Pressable>

            <Text style={styles.submitFootnote}>
              Demo only — this saves a request preview on this device. It does not contact emergency services or dispatch assistance.
            </Text>
          </>
        )}
        <View style={styles.footer} />
      </ScrollView>
    </KeyboardAvoidingView>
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
  screen: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIcon: {
    width: 54, height: 54, borderRadius: 17, backgroundColor: COLORS.primary,
    alignItems: "center", justifyContent: "center",
  },
  headerTextWrap: { flex: 1 },
  eyebrow: { color: COLORS.cyan, fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  pageTitle: { color: COLORS.white, fontSize: 27, fontWeight: "900", marginTop: 3 },
  demoBadge: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#3B2D16",
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
  },
  demoDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.orange },
  demoBadgeText: { color: COLORS.orange, fontSize: 10, fontWeight: "800" },
  pageSubtitle: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 18, marginBottom: 18 },
  emergencyCard: {
    backgroundColor: "#321D27", borderColor: "#74404A", borderWidth: 1,
    borderRadius: 20, padding: 16, marginBottom: 16,
  },
  emergencyTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  emergencyIcon: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: "#7F2938",
    alignItems: "center", justifyContent: "center",
  },
  emergencyCopy: { flex: 1 },
  emergencyTitle: { color: COLORS.white, fontSize: 15, fontWeight: "800" },
  emergencyNumber: { color: "#FCA5A5", fontSize: 27, lineHeight: 32, fontWeight: "900", marginTop: 2 },
  emergencyDescription: { color: "#E7BCC1", fontSize: 11, lineHeight: 17, marginTop: 3 },
  callButton: {
    minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 9, backgroundColor: "#B83245", borderRadius: 13, marginTop: 15, paddingHorizontal: 12,
  },
  callButtonText: { color: COLORS.white, fontSize: 13, fontWeight: "800", flex: 1, textAlign: "center" },
  callConfirmation: { backgroundColor: "#241820", borderRadius: 13, padding: 12, marginTop: 14 },
  callConfirmationText: { color: "#F3D7DA", fontSize: 11, lineHeight: 17 },
  confirmationActions: { flexDirection: "row", gap: 9, marginTop: 12 },
  cancelCallButton: {
    minHeight: 42, flex: 1, borderWidth: 1, borderColor: "#9D6570", borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  cancelCallText: { color: "#F3D7DA", fontSize: 11, fontWeight: "800" },
  confirmCallButton: {
    minHeight: 42, flex: 1.5, flexDirection: "row", gap: 7, backgroundColor: "#B83245",
    borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8,
  },
  confirmCallText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  emergencyFootnote: { color: "#D1AAB0", fontSize: 9, lineHeight: 14, marginTop: 11 },
  callError: { color: "#FCA5A5", fontSize: 10, lineHeight: 15, marginTop: 9 },
  infoBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: "#102B3D",
    borderColor: "#1B5367", borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 25,
  },
  infoBannerText: { flex: 1, color: "#C2D6E4", fontSize: 11, lineHeight: 18 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 5, marginBottom: 15 },
  stepNumber: {
    width: 43, height: 43, borderRadius: 13, backgroundColor: "#12364D",
    borderColor: "#1F5873", borderWidth: 1, alignItems: "center", justifyContent: "center",
  },
  stepNumberText: { color: COLORS.cyan, fontSize: 14, fontWeight: "900" },
  sectionHeadingCopy: { flex: 1 },
  sectionTitle: { color: COLORS.white, fontSize: 17, fontWeight: "900" },
  sectionSubtitle: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4 },
  optionList: { gap: 10, marginBottom: 28 },
  optionCard: {
    minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 16, padding: 12,
  },
  optionCardSelected: { borderColor: COLORS.cyan, backgroundColor: "#10283D" },
  optionIcon: {
    width: 44, height: 44, borderRadius: 13, backgroundColor: COLORS.surfaceLight,
    alignItems: "center", justifyContent: "center",
  },
  optionIconSelected: { backgroundColor: "#103D50" },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
  optionTitleSelected: { color: COLORS.cyan },
  optionSubtitle: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 15 },
  radioOuter: {
    width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, borderColor: "#60718A",
    alignItems: "center", justifyContent: "center",
  },
  radioOuterSelected: { borderColor: COLORS.cyan },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.cyan },
  inputCard: {
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 18, padding: 15, marginBottom: 16,
  },
  inputLabel: { color: COLORS.cyan, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  textInput: {
    color: COLORS.white, backgroundColor: COLORS.background, borderColor: COLORS.border,
    borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12,
    fontSize: 13, marginTop: 10,
  },
  descriptionInput: { minHeight: 105, lineHeight: 19 },
  characterCount: { color: COLORS.textSecondary, fontSize: 10, textAlign: "right", marginTop: 6 },
  inputDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: 17 },
  locationNote: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 10 },
  locationNoteText: { flex: 1, color: COLORS.textSecondary, fontSize: 10, lineHeight: 15 },
  validationNotice: {
    flexDirection: "row", alignItems: "center", gap: 8, padding: 11,
    borderRadius: 10, backgroundColor: "#3A2028", marginBottom: 13,
  },
  validationText: { color: "#FCA5A5", fontSize: 11, flex: 1 },
  submitButton: {
    minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    gap: 12, backgroundColor: COLORS.primary, borderRadius: 15, paddingHorizontal: 17,
  },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "900", flex: 1, textAlign: "center" },
  submitFootnote: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 12, paddingHorizontal: 8 },
  successCard: {
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 19, padding: 16, marginTop: 4,
  },
  successHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  successIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "#15372F", alignItems: "center", justifyContent: "center" },
  successHeadingWrap: { flex: 1 },
  successTitle: { color: COLORS.white, fontSize: 16, fontWeight: "900" },
  successSubtitle: { color: COLORS.textSecondary, fontSize: 11, marginTop: 4 },
  previewDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: 15 },
  previewRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 8 },
  previewRowLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: "700" },
  previewRowValue: { color: COLORS.white, fontSize: 11, fontWeight: "700", flex: 1, textAlign: "right" },
  previewDescription: { backgroundColor: COLORS.background, borderRadius: 12, padding: 12, marginTop: 10 },
  previewLabel: { color: COLORS.textSecondary, fontSize: 10, fontWeight: "900", marginBottom: 7 },
  previewDescriptionText: { color: COLORS.white, fontSize: 12, lineHeight: 19 },
  demoOnlyNotice: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: "#382D1B", borderRadius: 12, padding: 12, marginTop: 15 },
  demoOnlyText: { color: "#F2D59A", fontSize: 10, lineHeight: 16, flex: 1 },
  storageErrorNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: "#382D1B", padding: 10, borderRadius: 10, marginTop: 13 },
  storageErrorText: { color: "#F2D59A", fontSize: 10, lineHeight: 15, flex: 1 },
  secondaryButton: {
    minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, borderColor: COLORS.border, borderWidth: 1, borderRadius: 13, marginTop: 16,
  },
  secondaryButtonText: { color: COLORS.cyan, fontSize: 13, fontWeight: "800" },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  footer: { height: 20 },
});
