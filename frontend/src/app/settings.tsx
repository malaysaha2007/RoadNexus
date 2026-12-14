import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { COLORS } from "../constants/colors";
import {
  clearRoadNexusDemoActivity,
  DEFAULT_ROADNEXUS_SETTINGS,
  loadRoadNexusSettings,
  saveRoadNexusSettings,
  type RoadNexusSettings,
} from "../services/settingsStorage";

type NotificationKey = keyof RoadNexusSettings["notifications"];

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionAccent} />
      <View style={styles.sectionHeadingText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function SettingsField({
  label,
  value,
  placeholder,
  onChangeText,
  autoCapitalize = "sentences",
  keyboardType = "default",
  maxLength,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  keyboardType?: "default" | "phone-pad";
  maxLength?: number;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textSecondary}
        style={styles.input}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        keyboardType={keyboardType}
        maxLength={maxLength}
        selectionColor={COLORS.cyan}
      />
    </View>
  );
}

function PreferenceRow({
  icon,
  title,
  description,
  value,
  onValueChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.preferenceRow}>
      <View style={styles.preferenceIcon}>
        <Ionicons name={icon} size={20} color={COLORS.cyan} />
      </View>
      <View style={styles.preferenceCopy}>
        <Text style={styles.preferenceTitle}>{title}</Text>
        <Text style={styles.preferenceDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#334155", true: "#155E75" }}
        thumbColor={value ? COLORS.cyan : "#CBD5E1"}
      />
    </View>
  );
}

function IntegrationRow({
  icon,
  title,
  status,
  description,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  status: string;
  description: string;
}) {
  return (
    <View style={styles.integrationRow}>
      <View style={styles.integrationIcon}>
        <Ionicons name={icon} size={20} color={COLORS.cyan} />
      </View>
      <View style={styles.integrationCopy}>
        <Text style={styles.integrationTitle}>{title}</Text>
        <Text style={styles.integrationDescription}>{description}</Text>
      </View>
      <View style={styles.pendingStatus}>
        <View style={styles.pendingDot} />
        <Text style={styles.pendingText}>{status}</Text>
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const [settings, setSettings] = useState<RoadNexusSettings>(
    DEFAULT_ROADNEXUS_SETTINGS,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void loadRoadNexusSettings()
      .then((storedSettings) => {
        if (isMounted) {
          setSettings(storedSettings);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  function updateField<K extends keyof RoadNexusSettings>(
    key: K,
    value: RoadNexusSettings[K],
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateNotification(key: NotificationKey, value: boolean) {
    setSettings((current) => ({
      ...current,
      notifications: { ...current.notifications, [key]: value },
    }));
  }

  async function handleSave() {
    const contactName = settings.emergencyContactName.trim();
    const contactPhone = settings.emergencyContactPhone.trim();
    const phoneDigits = contactPhone.replace(/\D/g, "");

    if (Boolean(contactName) !== Boolean(contactPhone)) {
      Alert.alert(
        "Complete the emergency contact",
        "Enter both the contact name and phone number, or leave both fields empty.",
      );
      return;
    }

    if (contactPhone && (phoneDigits.length < 7 || phoneDigits.length > 15)) {
      Alert.alert(
        "Check the phone number",
        "Enter a phone number containing 7 to 15 digits.",
      );
      return;
    }

    if (!settings.vehicleName.trim()) {
      Alert.alert("Vehicle name required", "Enter a name for your vehicle.");
      return;
    }

    setSaving(true);
    try {
      const normalizedSettings: RoadNexusSettings = {
        ...settings,
        vehicleName: settings.vehicleName.trim(),
        registrationNumber: settings.registrationNumber.trim().toUpperCase(),
        emergencyContactName: contactName,
        emergencyContactPhone: contactPhone,
      };
      await saveRoadNexusSettings(normalizedSettings);
      setSettings(normalizedSettings);
      Alert.alert("Settings saved", "Your preferences are saved on this device.");
    } catch {
      Alert.alert(
        "Could not save settings",
        "Your changes were not saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleClearActivity() {
    setClearing(true);
    try {
      await clearRoadNexusDemoActivity();
      Alert.alert(
        "Local activity cleared",
        "Saved demo hazard reports and assistance requests have been removed. Your vehicle profile and preferences were kept.",
      );
    } catch {
      Alert.alert(
        "Could not clear activity",
        "The local activity history could not be removed. Please try again.",
      );
    } finally {
      setClearing(false);
    }
  }

  function confirmClearActivity() {
    Alert.alert(
      "Clear local demo activity?",
      "This permanently removes all locally saved hazard reports and help requests from this device. Your settings and contact details will remain.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear activity",
          style: "destructive",
          onPress: () => void handleClearActivity(),
        },
      ],
    );
  }

  function showPairingInfo() {
    Alert.alert(
      "Vehicle pairing is not available yet",
      "RoadNexus hardware pairing and device discovery will be added after the vehicle controller and communication backend are integrated.",
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>ROADNEXUS / PREFERENCES</Text>
          <Text style={styles.pageTitle}>Settings</Text>
          <Text style={styles.pageSubtitle}>
            Manage your vehicle profile, preferences and local app data.
          </Text>
        </View>

        <View style={styles.previewBanner}>
          <View style={styles.previewTopRow}>
            <View style={styles.previewPill}>
              <View style={styles.pendingDot} />
              <Text style={styles.previewPillText}>PROTOTYPE SETTINGS</Text>
            </View>
            <Text style={styles.deviceLabel}>On this device</Text>
          </View>
          <Text style={styles.previewText}>
            Profile details and preferences are stored locally. Hardware,
            location services and push notifications are not connected yet.
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={styles.loadingText}>Loading saved settings…</Text>
          </View>
        ) : null}

        {loadError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.orange} />
            <Text style={styles.errorText}>
              Saved preferences could not be read. You can still edit and try saving them.
            </Text>
          </View>
        ) : null}

        <SectionHeading
          title="VEHICLE PROFILE"
          subtitle="The vehicle identity shown in RoadNexus"
        />
        <View style={styles.card}>
          <SettingsField
            label="VEHICLE NAME"
            value={settings.vehicleName}
            placeholder="e.g. My Vehicle"
            onChangeText={(value) => updateField("vehicleName", value)}
            maxLength={32}
          />
          <SettingsField
            label="REGISTRATION NUMBER"
            value={settings.registrationNumber}
            placeholder="e.g. RJ 14 AB 1234"
            onChangeText={(value) => updateField("registrationNumber", value)}
            autoCapitalize="characters"
            maxLength={18}
          />
          <View style={styles.inlineInfo}>
            <Ionicons name="information-circle-outline" size={17} color={COLORS.textSecondary} />
            <Text style={styles.inlineInfoText}>
              This profile is for the app prototype. It is not verified against a vehicle or registration database.
            </Text>
          </View>
        </View>

        <SectionHeading
          title="EMERGENCY CONTACT"
          subtitle="Optional contact details stored on this device"
        />
        <View style={styles.card}>
          <SettingsField
            label="CONTACT NAME"
            value={settings.emergencyContactName}
            placeholder="e.g. Family member"
            onChangeText={(value) => updateField("emergencyContactName", value)}
            maxLength={48}
          />
          <SettingsField
            label="PHONE NUMBER"
            value={settings.emergencyContactPhone}
            placeholder="Enter phone number"
            onChangeText={(value) => updateField("emergencyContactPhone", value)}
            keyboardType="phone-pad"
            autoCapitalize="none"
            maxLength={20}
          />
          <View style={styles.warningBanner}>
            <Ionicons name="lock-closed-outline" size={17} color={COLORS.orange} />
            <Text style={styles.warningText}>
              Prototype storage is not encrypted. Use dummy contact details until secure storage is implemented. This contact is not automatically notified in an emergency.
            </Text>
          </View>
        </View>

        <SectionHeading
          title="NOTIFICATION PREFERENCES"
          subtitle="Saved choices for a future notification integration"
        />
        <View style={styles.card}>
          <PreferenceRow
            icon="warning-outline"
            title="Road hazard updates"
            description="Preference for nearby hazard notifications"
            value={settings.notifications.hazardUpdates}
            onValueChange={(value) => updateNotification("hazardUpdates", value)}
          />
          <View style={styles.separator} />
          <PreferenceRow
            icon="time-outline"
            title="Activity updates"
            description="Preference for report and request status updates"
            value={settings.notifications.activityUpdates}
            onValueChange={(value) => updateNotification("activityUpdates", value)}
          />
          <View style={styles.separator} />
          <PreferenceRow
            icon="alert-circle-outline"
            title="Emergency-related updates"
            description="Preference for important assistance updates"
            value={settings.notifications.emergencyUpdates}
            onValueChange={(value) => updateNotification("emergencyUpdates", value)}
          />
          <View style={styles.inlineInfo}>
            <Ionicons name="information-circle-outline" size={17} color={COLORS.textSecondary} />
            <Text style={styles.inlineInfoText}>
              These switches save preferences only. They do not enable push notifications or contact responders.
            </Text>
          </View>
        </View>

        <SectionHeading
          title="DEVICE & LOCATION"
          subtitle="Current integration status"
        />
        <View style={styles.card}>
          <IntegrationRow
            icon="car-outline"
            title="Vehicle device"
            status="Not linked"
            description="Controller pairing is pending"
          />
          <View style={styles.separator} />
          <IntegrationRow
            icon="navigate-outline"
            title="GPS location"
            status="Unavailable"
            description="Automatic location capture is not connected"
          />
          <View style={styles.separator} />
          <IntegrationRow
            icon="git-network-outline"
            title="V2V network"
            status="Offline"
            description="Communication backend is not connected"
          />
          <Pressable
            onPress={showPairingInfo}
            style={({ pressed }) => [styles.outlineAction, pressed && styles.pressed]}
          >
            <Ionicons name="bluetooth-outline" size={19} color={COLORS.cyan} />
            <Text style={styles.outlineActionText}>Device setup</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.cyan} />
          </Pressable>
        </View>

        <SectionHeading
          title="APP APPEARANCE"
          subtitle="Display preferences"
        />
        <View style={styles.card}>
          <View style={styles.appearanceRow}>
            <View style={styles.preferenceIcon}>
              <Ionicons name="moon-outline" size={20} color={COLORS.cyan} />
            </View>
            <View style={styles.preferenceCopy}>
              <Text style={styles.preferenceTitle}>Dark appearance</Text>
              <Text style={styles.preferenceDescription}>
                RoadNexus prototype theme
              </Text>
            </View>
            <View style={styles.currentPill}>
              <Text style={styles.currentPillText}>CURRENT</Text>
            </View>
          </View>
          <Text style={styles.appearanceNote}>
            Additional themes and display controls can be added in a later UI pass.
          </Text>
        </View>

        <SectionHeading
          title="LOCAL DATA MANAGEMENT"
          subtitle="Manage demo activity saved on this device"
        />
        <View style={styles.dangerCard}>
          <View style={styles.dangerHeader}>
            <View style={styles.dangerIcon}>
              <Ionicons name="trash-outline" size={21} color={COLORS.red} />
            </View>
            <View style={styles.preferenceCopy}>
              <Text style={styles.preferenceTitle}>Clear demo activity</Text>
              <Text style={styles.preferenceDescription}>
                Remove saved hazard reports and assistance requests
              </Text>
            </View>
          </View>
          <Text style={styles.dangerNote}>
            This does not delete your vehicle profile, contact details or notification preferences.
          </Text>
          <Pressable
            disabled={clearing}
            onPress={confirmClearActivity}
            style={({ pressed }) => [
              styles.dangerButton,
              pressed && styles.pressed,
              clearing && styles.disabledButton,
            ]}
          >
            {clearing ? (
              <ActivityIndicator color={COLORS.red} />
            ) : (
              <Ionicons name="trash-bin-outline" size={18} color={COLORS.red} />
            )}
            <Text style={styles.dangerButtonText}>
              {clearing ? "Clearing…" : "Clear local reports & requests"}
            </Text>
          </Pressable>
        </View>

        <Pressable
          disabled={saving || loading}
          onPress={() => void handleSave()}
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.savePressed,
            (saving || loading) && styles.disabledButton,
          ]}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Ionicons name="save-outline" size={21} color={COLORS.white} />
          )}
          <Text style={styles.saveButtonText}>
            {saving ? "Saving preferences…" : "Save preferences"}
          </Text>
          {!saving ? <Ionicons name="arrow-forward" size={20} color={COLORS.white} /> : null}
        </Pressable>

        <View style={styles.aboutFooter}>
          <View style={styles.aboutLogo}>
            <Ionicons name="shield-checkmark" size={18} color={COLORS.white} />
          </View>
          <Text style={styles.aboutTitle}>RoadNexus</Text>
          <Text style={styles.aboutVersion}>Prototype · Version 1.0</Text>
          <Text style={styles.aboutDescription}>
            Connected road safety concept. Hardware, GPS, cloud and V2V integrations are under development.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 42,
  },
  header: {
    marginBottom: 22,
  },
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 10,
  },
  pageTitle: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  pageSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  previewBanner: {
    backgroundColor: "#102D43",
    borderWidth: 1,
    borderColor: "#1C5368",
    borderRadius: 20,
    padding: 17,
    marginBottom: 28,
  },
  previewTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  previewPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#173F51",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  previewPillText: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  deviceLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  previewText: {
    color: "#C0D1DF",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 13,
  },
  loadingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: 14,
    marginBottom: 18,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#382C1B",
    borderRadius: 13,
    padding: 13,
    marginBottom: 18,
  },
  errorText: {
    color: "#F5D69A",
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 7,
    marginBottom: 14,
  },
  sectionAccent: {
    width: 4,
    height: 24,
    borderRadius: 4,
    backgroundColor: COLORS.cyan,
  },
  sectionHeadingText: {
    flex: 1,
  },
  sectionTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 19,
    padding: 16,
    marginBottom: 25,
  },
  fieldGroup: {
    marginBottom: 17,
  },
  fieldLabel: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 8,
  },
  input: {
    minHeight: 49,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: COLORS.white,
    fontSize: 14,
  },
  inlineInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 2,
  },
  inlineInfoText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: "#382C1B",
    borderRadius: 12,
    padding: 12,
    marginTop: 1,
  },
  warningText: {
    flex: 1,
    color: "#F5D69A",
    fontSize: 10,
    lineHeight: 16,
  },
  preferenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 10,
  },
  preferenceIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#103247",
    alignItems: "center",
    justifyContent: "center",
  },
  preferenceCopy: {
    flex: 1,
  },
  preferenceTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  preferenceDescription: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 5,
  },
  integrationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
  },
  integrationIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#103247",
    alignItems: "center",
    justifyContent: "center",
  },
  integrationCopy: {
    flex: 1,
  },
  integrationTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  integrationDescription: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  pendingStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#382C1B",
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
  },
  pendingDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: COLORS.orange,
  },
  pendingText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: "800",
  },
  outlineAction: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    marginTop: 15,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  outlineActionText: {
    flex: 1,
    color: COLORS.cyan,
    fontSize: 12,
    fontWeight: "800",
  },
  appearanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  currentPill: {
    backgroundColor: "#173F51",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  currentPillText: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "900",
  },
  appearanceNote: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 13,
  },
  dangerCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "#5B2935",
    borderRadius: 19,
    padding: 16,
    marginBottom: 22,
  },
  dangerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  dangerIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#3B202B",
    alignItems: "center",
    justifyContent: "center",
  },
  dangerNote: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 13,
  },
  dangerButton: {
    minHeight: 47,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: "#7F3342",
    borderRadius: 12,
    marginTop: 14,
  },
  dangerButtonText: {
    color: "#FCA5A5",
    fontSize: 11,
    fontWeight: "800",
  },
  saveButton: {
    minHeight: 58,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "900",
    flex: 1,
    textAlign: "center",
  },
  savePressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  pressed: {
    opacity: 0.8,
  },
  disabledButton: {
    opacity: 0.6,
  },
  aboutFooter: {
    alignItems: "center",
    paddingTop: 28,
    paddingHorizontal: 18,
  },
  aboutLogo: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  aboutTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },
  aboutVersion: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 4,
  },
  aboutDescription: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 9,
  },
});
