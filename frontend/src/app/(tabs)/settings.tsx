import type { StoredProfile } from "@/types/profile";
import SystemReadinessCard from "@/components/home/SystemReadinessCard";
import PrototypeSettings from "@/components/settings/PrototypeSettings";
import { api, failure, signOut, useAccount, useRecord } from "@/services/api";
import React, { useState } from "react";
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "@/constants/colors";
import SettingsSection from "@/components/settings/SettingsSection";
import SettingsRow from "@/components/settings/SettingsRow";
import SettingsToggleRow from "@/components/settings/SettingsToggleRow";
import { LockSettings } from "@/components/auth/AppLock";

type Preferences = Record<"activityUpdates" | "emergencyUpdates" | "hazardAlerts" | "soundAlerts" | "vibrationAlerts" | "nearbyVehicleAlerts" | "anonymousSharing", boolean>;

export default function SettingsScreen() {
  const account = useAccount();
  const {data:profile} = useRecord<StoredProfile|null>("/profile");
  const contact = profile?.contacts?.[0];
  const { data, setData, error, retry } = useRecord<Preferences>("/settings");
  const [saving, setSaving] = useState(false);

  async function change(key: keyof Preferences, value: boolean) {
    if (!data || saving) return;
    setSaving(true);
    try {
      setData(await api<Preferences>("/settings", "PUT", { ...data, [key]: value }));
    } catch (error) { failure(error); }
    finally { setSaving(false); }
  }

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>PERSONALISE YOUR EXPERIENCE</Text>
            <Text style={styles.heading}>Settings</Text>
            <Text style={styles.headerSubtitle}>
              Manage your RoadNexus preferences.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="settings-outline"
              size={25}
              color={COLORS.cyan}
            />
          </View>
        </View>

        {/* Intro card */}
        <View style={styles.introCard}>
          <View style={styles.introIcon}>
            <Ionicons
              name="shield-checkmark"
              size={25}
              color={COLORS.cyan}
            />
          </View>

          <View style={styles.introText}>
            <Text style={styles.introTitle}>Your safety, your control</Text>
            <Text style={styles.introSubtitle}>
              Configure how RoadNexus keeps you informed on the road.
            </Text>
          </View>
        </View>

        <SettingsSection title="PROFILE">
          <SettingsRow icon="car-outline" title="Vehicle profile"
            subtitle={[profile?.vehicleName,profile?.vehicleNumber].filter(Boolean).join(" · ") || "View and edit your vehicle"} onPress={() => router.push("/profile")} />
          <SettingsRow icon="people-outline" title="Emergency contacts"
            subtitle={[contact?.name,contact?.phone].filter(Boolean).join(" · ") || "View and edit emergency contacts"} onPress={() => router.push("/profile")} />
          <SettingsRow icon="log-out-outline" title="Sign out"
            subtitle={account ?? ""} onPress={signOut} />
        </SettingsSection>
        <LockSettings />
        <SystemReadinessCard />
        <PrototypeSettings />
        <Text style={styles.headerSubtitle} onPress={retry}>
          {error ? "Offline. Tap to retry" : !data ? "Loading..." : saving ? "Saving..." :
            "Nearby alerts update while RoadNexus is open."}
        </Text>
        {data && !error && <View pointerEvents={saving ? "none" : "auto"}>
        <SettingsSection title="ALERT PREFERENCES">
          <SettingsToggleRow
            icon="warning-outline"
            title="Road hazard alerts"
            subtitle="Show reported hazards within 500 m in Home and Notifications."
            value={data.hazardAlerts}
            onValueChange={value => change("hazardAlerts", value)}
          />

          <SettingsToggleRow icon="time-outline" title="Activity updates"
            subtitle="Show submitted reports and drafts in your inbox."
            value={data.activityUpdates} onValueChange={value=>change("activityUpdates",value)} />
          <SettingsToggleRow icon="hand-left-outline" title="Emergency-related updates"
            subtitle="Show confirmations for your private help records."
            value={data.emergencyUpdates} onValueChange={value=>change("emergencyUpdates",value)} />
          <SettingsToggleRow
            icon="volume-high-outline"
            title="Sound alerts"
            subtitle="Play a sound when an important alert is received."
            value={data.soundAlerts}
            onValueChange={value => change("soundAlerts", value)}
          />

          <SettingsToggleRow
            icon="phone-portrait-outline"
            title="Vibration alerts"
            subtitle="Use vibration for important road notifications."
            value={data.vibrationAlerts}
            onValueChange={value => change("vibrationAlerts", value)}
          />

          <SettingsToggleRow
            icon="car-outline"
            title="Nearby vehicle alerts"
            subtitle="Receive relevant safety updates from nearby vehicles."
            value={data.nearbyVehicleAlerts}
            onValueChange={value => change("nearbyVehicleAlerts", value)}
          />
        </SettingsSection>

        {/* Privacy */}
        <SettingsSection title="PRIVACY & DATA">
          <SettingsToggleRow
            icon="share-social-outline"
            title="Anonymous hazard sharing"
            subtitle="Share the type and approximate distance of your reports with nearby drivers."
            value={data.anonymousSharing}
            onValueChange={value => change("anonymousSharing", value)}
          />
        </SettingsSection>

        </View>}
        <SettingsSection title="APP APPEARANCE">
          <View style={{flexDirection:"row",padding:16,gap:12,alignItems:"center"}}>
            <Ionicons name="moon-outline" size={20} color={COLORS.cyan}/>
            <Text style={[styles.introTitle,{flex:1}]}>Dark appearance</Text>
            <Text style={styles.introSubtitle}>CURRENT</Text>
          </View>
        </SettingsSection>
        <SettingsSection title="SUPPORT">
          <SettingsRow
            icon="help-circle-outline"
            title="Help & Support"
            subtitle="Get assistance and learn how RoadNexus works."
            onPress={() => router.push("/help")}
          />
        </SettingsSection>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerLogo}>
            <Ionicons
              name="shield-checkmark"
              size={17}
              color={COLORS.cyan}
            />
            <Text style={styles.footerBrand}>RoadNexus</Text>
          </View>

          <Text style={styles.footerText}>
            Safer roads through connected vehicles.
          </Text>

          <Text style={styles.versionText}>
            Preferences are saved to your account.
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 35,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  heading: {
    color: COLORS.white,
    fontSize: 29,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  headerSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 6,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  // Intro card
  introCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#102744",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1D4166",
    padding: 17,
    marginBottom: 28,
  },
  introIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: "#173B5C",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  introText: {
    flex: 1,
  },
  introTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  introSubtitle: {
    color: "#A9BCD2",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },

  // Footer
  footer: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 15,
  },
  footerLogo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  footerBrand: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  footerText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 8,
  },
  versionText: {
    color: "#64748B",
    fontSize: 10,
    marginTop: 14,
    textAlign: "center",
  },
});
