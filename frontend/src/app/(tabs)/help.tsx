import { api, failure, notify } from "@/services/api";
import { useState } from "react";

import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  StatusBar,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "@/constants/colors";
import { HelpCategoryId } from "@/types/help";

import SectionHeader from "@/components/home/SectionHeader";
import HelpCategoryGrid from "@/components/help/HelpCategoryGrid";
import LocationCard from "@/components/report/LocationCard";
import { ReportLocation } from "@/types/report";
import EmergencyNotice from "@/components/help/EmergencyNotice";

export default function HelpScreen() {
  const [selectedCategory, setSelectedCategory] =
    useState<HelpCategoryId | null>(null);

  const [location, setLocation] = useState<ReportLocation | null>(null);
  const [description, setDescription] = useState("");

  const [saving, setSaving] = useState(false);
  const handleSubmit = async () => {
    if (saving) return;
    if (!selectedCategory) {
      notify(
        "Select an emergency",
        "Please select the type of assistance you need."
      );
      return;
    }

    if (!location) return notify("Location required", "Detect your location first.");
    setSaving(true);
    try {
      await api("/help", "POST", { category: selectedCategory, description, location });
      setDescription("");
      setLocation(null);
      setSelectedCategory(null);
      notify("Request saved", "No responders were contacted.");
    } catch (error) { failure(error); }
    finally { setSaving(false); }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {/* Page Header */}
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={26}
              color={COLORS.white}
            />
          </View>

          <Text style={styles.title}>Need Assistance?</Text>

          <Text style={styles.subtitle}>
            Log a request privately. No assistance will be dispatched.
          </Text>
        </View>

        {/* Emergency Notice */}
        <EmergencyNotice />

        {/* Emergency Categories */}
        <SectionHeader
          title="TYPE OF ASSISTANCE"
          subtitle="What kind of help do you need?"
        />

        <HelpCategoryGrid
          selectedCategory={selectedCategory}
          onSelect={setSelectedCategory}
        />

        {/* Additional Information */}
        <SectionHeader
          title="EMERGENCY DETAILS"
          subtitle="Tell us what happened"
        />

        <View style={styles.descriptionCard}>
          <TextInput
            style={styles.input}
            placeholder="Describe your situation, vehicle problem or nearby landmark..."
            placeholderTextColor={COLORS.textSecondary}
            multiline
            maxLength={500}
            value={description}
            onChangeText={setDescription}
            textAlignVertical="top"
          />

          <Text style={styles.characterCount}>
            {description.length}/500
          </Text>
        </View>

        {/* Location */}
        <SectionHeader
          title="YOUR LOCATION"
          subtitle="Save your position with this request"
        />

        <LocationCard location={location} onLocationChange={setLocation} />

        {/* Submit */}
        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            pressed && styles.submitPressed,
          ]}
          disabled={saving} onPress={handleSubmit}
        >
          <Ionicons
            name="hand-left-outline"
            size={19}
            color={COLORS.white}
          />

          <Text style={styles.submitText}>
            {saving ? "Saving..." : "Save Help Request"}
          </Text>

          <Ionicons
            name="arrow-forward-outline"
            size={18}
            color={COLORS.white}
          />
        </Pressable>

        <Text style={styles.footerNote}>
          Your safety comes first. Do not use your phone while driving.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 35,
  },

  header: {
    marginBottom: 23,
  },

  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },

  title: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "800",
  },

  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
    maxWidth: 310,
  },

  descriptionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 24,
  },

  input: {
    minHeight: 110,
    color: COLORS.white,
    fontSize: 13,
    lineHeight: 20,
  },

  characterCount: {
    color: COLORS.textSecondary,
    fontSize: 10,
    textAlign: "right",
    marginTop: 8,
  },

  submitButton: {
    height: 55,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 11,
    marginTop: 25,
  },

  submitPressed: {
    opacity: 0.8,
  },

  submitText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },

  footerNote: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 16,
  },
});
