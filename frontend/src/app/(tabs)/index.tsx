import { View, ScrollView, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";

import { COLORS } from "@/constants/colors";
import { QUICK_ACTIONS } from "@/constants/homeData";

import HomeHeader from "@/components/home/HomeHeader";
import SectionHeader from "@/components/home/SectionHeader";
import SystemReadinessCard from "@/components/home/SystemReadinessCard";
import VehicleCard from "@/components/home/VehicleCard";
import SafetyAlertCard from "@/components/home/SafetyAlertCard";
import QuickActionCard from "@/components/home/QuickActionCard";
import NetworkCard from "@/components/home/NetworkCard";
import RecentActivityCard from "@/components/home/RecentActivityCard";

import { useRecord } from "@/services/api";
import type { StoredProfile } from "@/types/profile";

export default function HomeScreen() {
  const {data,error} = useRecord<StoredProfile | null>("/profile");
  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <HomeHeader profile={data} />

        <SystemReadinessCard />

        <SectionHeader
          title="YOUR VEHICLE"
          subtitle="Vehicle profile and telemetry status"
        />
        <VehicleCard data={data} error={error} />

        <SectionHeader
          title="ROAD SAFETY"
          subtitle="Hazard monitoring and nearby alerts"
        />
        <SafetyAlertCard />

        <SectionHeader
          title="QUICK ACTIONS"
          subtitle="Get assistance whenever you need it"
        />
        <View style={styles.actions}>
          {QUICK_ACTIONS.map((action) => (
            <QuickActionCard key={action.title} action={action} />
          ))}
        </View>

        <SectionHeader
          title="V2V NETWORK"
          subtitle="Cooperative vehicle communication"
        />
        <NetworkCard />

        <SectionHeader
          title="RECENT ACTIVITY"
          subtitle="Your reports and assistance requests"
        />
        <RecentActivityCard />

        <View style={styles.footer} />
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
    paddingTop: 16,
    paddingBottom: 30,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 8,
  },
  footer: {
    height: 14,
  },
});
