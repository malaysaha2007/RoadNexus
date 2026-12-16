import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS } from "../constants/colors";
import { saveDemoReport } from "../services/demoReportStorage";
import type { DemoReport } from "../types/demoReport";

type HazardId =
  | "pothole"
  | "debris"
  | "blockage"
  | "traffic"
  | "accident"
  | "fire"
  | "breakdown"
  | "other";

type Severity = "Low" | "Moderate" | "High" | "Critical";

type HazardOption = {
  id: HazardId;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
};


const HAZARDS: HazardOption[] = [
  {
    id: "pothole",
    title: "Pothole",
    subtitle: "Road surface damage",
    icon: "warning-outline",
  },
  {
    id: "debris",
    title: "Debris",
    subtitle: "Objects on the road",
    icon: "cube-outline",
  },
  {
    id: "blockage",
    title: "Road blockage",
    subtitle: "Lane or road closed",
    icon: "remove-circle-outline",
  },
  {
    id: "traffic",
    title: "Heavy traffic",
    subtitle: "Slow or stopped flow",
    icon: "car-outline",
  },
  {
    id: "accident",
    title: "Accident",
    subtitle: "Collision or crash",
    icon: "alert-circle-outline",
  },
  {
    id: "fire",
    title: "Fire / smoke",
    subtitle: "Possible fire hazard",
    icon: "flame-outline",
  },
  {
    id: "breakdown",
    title: "Vehicle breakdown",
    subtitle: "Disabled vehicle",
    icon: "build-outline",
  },
  {
    id: "other",
    title: "Other",
    subtitle: "Something else",
    icon: "ellipsis-horizontal-circle-outline",
  },
];

const SEVERITIES: Severity[] = ["Low", "Moderate", "High", "Critical"];

const SEVERITY_COLORS: Record<Severity, string> = {
  Low: "#22C55E",
  Moderate: "#F59E0B",
  High: "#F97316",
  Critical: "#EF4444",
};

export default function ReportScreen() {
  const [selectedHazard, setSelectedHazard] = useState<HazardId | null>(null);
  const [selectedSeverity, setSelectedSeverity] = useState<Severity | null>(null);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [validationMessage, setValidationMessage] = useState("");
  const [demoReport, setDemoReport] = useState<DemoReport | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [storageError, setStorageError] = useState("");

  const updateForm = () => {
    setDemoReport(null);
    setValidationMessage("");
  };

  const handleSubmit = async () => {
    if (!selectedHazard || !selectedSeverity) {
      setValidationMessage("Please select a hazard type and severity before continuing.");
      return;
    }

    const hazard = HAZARDS.find((item) => item.id === selectedHazard);
    if (!hazard) {
      setValidationMessage("Please select a valid hazard type.");
      return;
    }

    const now = new Date();
    const report: DemoReport = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
      hazard: hazard.title,
      severity: selectedSeverity,
      description: description.trim(),
      location: location.trim(),
      reportedAt: now.toISOString(),
    };

    setValidationMessage("");
    setStorageError("");
    setIsSaving(true);

    try {
      await saveDemoReport(report);
    } catch {
      setStorageError(
        "This preview could not be saved to local history. It is visible on this screen only."
      );
    } finally {
      setDemoReport(report);
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setSelectedHazard(null);
    setSelectedSeverity(null);
    setDescription("");
    setLocation("");
    setValidationMessage("");
    setStorageError("");
    setDemoReport(null);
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
            <Ionicons name="warning-outline" size={25} color={COLORS.white} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>ROADNEXUS • COMMUNITY SAFETY</Text>
            <Text style={styles.pageTitle}>Report a Hazard</Text>
          </View>
          <View style={styles.demoBadge}>
            <View style={styles.demoDot} />
            <Text style={styles.demoBadgeText}>DEMO</Text>
          </View>
        </View>

        <Text style={styles.pageSubtitle}>
          Help other drivers stay informed. Share a road issue you have noticed.
        </Text>

        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={21} color={COLORS.cyan} />
          <Text style={styles.infoBannerText}>
            Choose the hazard and add any useful details. Your report will be shown as a local demo preview only.
          </Text>
        </View>

        {demoReport ? (
          <View style={styles.successCard}>
            <View style={styles.successHeader}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-circle" size={25} color={COLORS.green} />
              </View>
              <View style={styles.successHeadingWrap}>
                <Text style={styles.successTitle}>Demo report prepared</Text>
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
            <PreviewRow label="Hazard" value={demoReport.hazard} />
            <PreviewRow
              label="Severity"
              value={demoReport.severity}
              valueColor={SEVERITY_COLORS[demoReport.severity]}
            />
            <PreviewRow
              label="Location"
              value={demoReport.location || "Not provided"}
            />
            <PreviewRow
              label="Reported at"
              value={new Date(demoReport.reportedAt).toLocaleString()}
            />
            {demoReport.description ? (
              <View style={styles.previewDescription}>
                <Text style={styles.previewLabel}>DETAILS</Text>
                <Text style={styles.previewDescriptionText}>{demoReport.description}</Text>
              </View>
            ) : null}
            <View style={styles.demoOnlyNotice}>
              <Ionicons name="cloud-offline-outline" size={18} color={COLORS.orange} />
              <Text style={styles.demoOnlyText}>
                Saved locally on this device only. Not sent to a server or emergency services.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={resetForm}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="add-circle-outline" size={19} color={COLORS.cyan} />
              <Text style={styles.secondaryButtonText}>Create another report</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <SectionHeading
              number="01"
              title="Select hazard type"
              subtitle="What did you notice on the road?"
            />

            <View style={styles.hazardGrid}>
              {HAZARDS.map((hazard) => {
                const selected = selectedHazard === hazard.id;
                return (
                  <Pressable
                    key={hazard.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      updateForm();
                      setSelectedHazard(hazard.id);
                    }}
                    style={({ pressed }) => [
                      styles.hazardCard,
                      selected && styles.hazardCardSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.hazardIconWrap, selected && styles.hazardIconWrapSelected]}>
                      <Ionicons
                        name={hazard.icon}
                        size={22}
                        color={selected ? COLORS.cyan : COLORS.textSecondary}
                      />
                    </View>
                    <Text style={[styles.hazardTitle, selected && styles.hazardTitleSelected]}>
                      {hazard.title}
                    </Text>
                    <Text style={styles.hazardSubtitle}>{hazard.subtitle}</Text>
                    {selected ? (
                      <View style={styles.selectedCheck}>
                        <Ionicons name="checkmark" size={13} color={COLORS.background} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <SectionHeading
              number="02"
              title="Set severity"
              subtitle="How serious is the situation?"
            />

            <View style={styles.severityCard}>
              <View style={styles.severityOptions}>
                {SEVERITIES.map((severity) => {
                  const selected = selectedSeverity === severity;
                  const color = SEVERITY_COLORS[severity];
                  return (
                    <Pressable
                      key={severity}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        updateForm();
                        setSelectedSeverity(severity);
                      }}
                      style={({ pressed }) => [
                        styles.severityOption,
                        selected && { borderColor: color, backgroundColor: `${color}18` },
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={[styles.severityDot, { backgroundColor: color }]} />
                      <Text
                        style={[
                          styles.severityText,
                          selected && { color, fontWeight: "700" },
                        ]}
                      >
                        {severity}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.helperText}>
                Select Critical only when there is an immediate risk to road users.
              </Text>
            </View>

            <SectionHeading
              number="03"
              title="Add details"
              subtitle="Optional information that can help other drivers"
            />

            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>DESCRIPTION</Text>
              <TextInput
                value={description}
                onChangeText={(value) => {
                  updateForm();
                  setDescription(value);
                }}
                placeholder="Describe what happened and which lane or direction is affected..."
                placeholderTextColor={COLORS.textSecondary}
                multiline
                maxLength={300}
                textAlignVertical="top"
                style={styles.descriptionInput}
              />
              <Text style={styles.characterCount}>{description.length}/300</Text>
            </View>

            <SectionHeading
              number="04"
              title="Location"
              subtitle="Where is the hazard?"
            />

            <View style={styles.locationCard}>
              <View style={styles.locationHeader}>
                <View style={styles.locationIconWrap}>
                  <Ionicons name="navigate-outline" size={22} color={COLORS.cyan} />
                </View>
                <View style={styles.locationHeaderText}>
                  <Text style={styles.locationTitle}>Device GPS</Text>
                  <Text style={styles.locationDescription}>
                    Automatic GPS capture is pending integration.
                  </Text>
                </View>
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>PENDING</Text>
                </View>
              </View>
              <View style={styles.locationDivider} />
              <Text style={styles.fieldLabel}>LANDMARK OR ROAD NAME (OPTIONAL)</Text>
              <TextInput
                value={location}
                onChangeText={(value) => {
                  updateForm();
                  setLocation(value);
                }}
                placeholder="e.g. Tonk Road near a major crossing"
                placeholderTextColor={COLORS.textSecondary}
                style={styles.locationInput}
                maxLength={120}
                returnKeyType="done"
              />
              <View style={styles.manualLocationNote}>
                <Ionicons name="information-circle-outline" size={16} color={COLORS.textSecondary} />
                <Text style={styles.manualLocationText}>
                  This is a manual text field, not a verified GPS position.
                </Text>
              </View>
            </View>

            {validationMessage ? (
              <View style={styles.validationBanner}>
                <Ionicons name="alert-circle-outline" size={19} color={COLORS.red} />
                <Text style={styles.validationText}>{validationMessage}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => void handleSubmit()}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.submitButton,
                (pressed || isSaving) && styles.submitButtonPressed,
              ]}
            >
              <Ionicons name="send-outline" size={19} color={COLORS.white} />
              <Text style={styles.submitButtonText}>
                {isSaving ? "Saving report..." : "Submit report"}
              </Text>
              <Ionicons name="arrow-forward" size={19} color={COLORS.white} />
            </Pressable>
            <Text style={styles.submitDisclaimer}>
              Demo only — this creates an on-screen preview. It does not contact emergency services or transmit a report.
            </Text>
          </>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SectionHeading({
  number,
  title,
  subtitle,
}: {
  number: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionNumber}>
        <Text style={styles.sectionNumberText}>{number}</Text>
      </View>
      <View style={styles.sectionHeadingText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function PreviewRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.previewRow}>
      <Text style={styles.previewLabel}>{label}</Text>
      <Text style={[styles.previewValue, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: {
    flex: 1,
  },
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 3,
  },
  pageTitle: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
  },
  demoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#3A2D19",
    borderRadius: 12,
  },
  demoDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.orange,
  },
  demoBadgeText: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  pageSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 14,
    marginBottom: 18,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#0C263B",
    borderWidth: 1,
    borderColor: "#16445A",
    marginBottom: 25,
  },
  infoBannerText: {
    flex: 1,
    color: "#B8D6E3",
    fontSize: 12,
    lineHeight: 18,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 14,
    gap: 11,
  },
  sectionNumber: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#102F4C",
    borderWidth: 1,
    borderColor: "#1B4D71",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionNumberText: {
    color: COLORS.cyan,
    fontSize: 12,
    fontWeight: "800",
  },
  sectionHeadingText: {
    flex: 1,
  },
  sectionTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
  },
  hazardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 22,
  },
  hazardCard: {
    width: "48.5%",
    minHeight: 116,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 17,
    padding: 13,
    position: "relative",
  },
  hazardCardSelected: {
    backgroundColor: "#102B48",
    borderColor: COLORS.cyan,
    borderWidth: 1.5,
  },
  hazardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  hazardIconWrapSelected: {
    backgroundColor: "#16445A",
  },
  hazardTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  hazardTitleSelected: {
    color: "#67E8F9",
  },
  hazardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  selectedCheck: {
    position: "absolute",
    right: 10,
    top: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.cyan,
    alignItems: "center",
    justifyContent: "center",
  },
  severityCard: {
    padding: 13,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 22,
  },
  severityOptions: {
    flexDirection: "row",
    gap: 6,
  },
  severityOption: {
    flex: 1,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceLight,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 3,
  },
  severityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  severityText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 11,
  },
  formCard: {
    padding: 15,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 22,
  },
  fieldLabel: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 10,
  },
  descriptionInput: {
    minHeight: 112,
    color: COLORS.white,
    fontSize: 13,
    lineHeight: 20,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  characterCount: {
    color: COLORS.textSecondary,
    fontSize: 10,
    textAlign: "right",
    marginTop: 7,
  },
  locationCard: {
    padding: 15,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  locationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  locationIconWrap: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#103449",
    alignItems: "center",
    justifyContent: "center",
  },
  locationHeaderText: {
    flex: 1,
  },
  locationTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  locationDescription: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  pendingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#3A2D19",
  },
  pendingBadgeText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  locationDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 15,
  },
  locationInput: {
    minHeight: 46,
    color: COLORS.white,
    fontSize: 12,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  manualLocationNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 10,
  },
  manualLocationText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
  },
  validationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#71333A",
    backgroundColor: "#351D29",
    padding: 12,
    marginBottom: 13,
  },
  validationText: {
    flex: 1,
    color: "#FCA5A5",
    fontSize: 12,
    lineHeight: 17,
  },
  submitButton: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
    paddingHorizontal: 18,
    marginTop: 2,
  },
  submitButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    flex: 1,
    textAlign: "center",
  },
  submitDisclaimer: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
    marginTop: 10,
    paddingHorizontal: 8,
  },
  successCard: {
    padding: 17,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    marginBottom: 20,
  },
  successHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  successIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#123528",
    alignItems: "center",
    justifyContent: "center",
  },
  successHeadingWrap: {
    flex: 1,
  },
  successTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "800",
  },
  successSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3,
  },
  storageErrorNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#332819",
    marginTop: 13,
  },
  storageErrorText: {
    flex: 1,
    color: "#F6C77A",
    fontSize: 10,
    lineHeight: 15,
  },
  previewDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 15,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 11,
  },
  previewLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  previewValue: {
    flex: 1,
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
  },
  previewDescription: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    marginTop: 2,
    marginBottom: 12,
  },
  previewDescriptionText: {
    color: COLORS.white,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  demoOnlyNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 11,
    borderRadius: 11,
    backgroundColor: "#332819",
    marginTop: 3,
  },
  demoOnlyText: {
    flex: 1,
    color: "#F6C77A",
    fontSize: 10,
    lineHeight: 15,
  },
  secondaryButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 14,
  },
  secondaryButtonText: {
    color: COLORS.cyan,
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
  bottomSpacer: {
    height: 18,
  },
});
