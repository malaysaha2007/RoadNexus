import { useCallback, useState } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { COLORS } from "@/constants/colors";
import { QUICK_ACTIONS } from "@/constants/homeData";
import { useRecord } from "@/services/api";
import type { StoredProfile } from "@/types/profile";

import HomeHeader from "@/components/home/HomeHeader";
import SectionHeader from "@/components/home/SectionHeader";
import SystemReadinessCard from "@/components/home/SystemReadinessCard";
import VehicleCard from "@/components/home/VehicleCard";
import SafetyAlertCard from "@/components/home/SafetyAlertCard";
import QuickActionCard from "@/components/home/QuickActionCard";
import NetworkCard from "@/components/home/NetworkCard";
import RecentActivity, {
  type ActivityEntry,
} from "@/components/home/RecentActivity";

export default function HomeScreen() {
  const {
    data: profileData,
    error: profileError,
    refresh: refreshProfile,
  } = useRecord<StoredProfile | null>("/profile");

  const {
    data: activityData,
    loading: activityLoading,
    error: activityError,
    refresh: refreshActivity,
    retry: retryActivity,
  } = useRecord<ActivityEntry[]>("/activity", 10000);

  const [refreshing, setRefreshing] = useState(false);

  const refreshHome = useCallback(async () => {
    setRefreshing(true);

    try {
      await Promise.all([
        refreshProfile(),
        refreshActivity(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile, refreshActivity]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshHome}
            tintColor={COLORS.cyan}
            colors={[COLORS.cyan]}
            progressBackgroundColor={COLORS.surface}
          />
        }
      >
        <HomeHeader profile={profileData} />

        <SystemReadinessCard />

        <SectionHeader
          title="YOUR VEHICLE"
          subtitle="Vehicle profile and telemetry status"
        />

        <VehicleCard
          data={profileData}
          error={profileError}
        />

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
          {QUICK_ACTIONS.map(action => (
            <QuickActionCard
              key={action.title}
              action={action}
            />
          ))}
        </View>

        <SectionHeader
          title="V2V NETWORK"
          subtitle="Cooperative vehicle communication"
        />

        <NetworkCard />

        <SectionHeader
          title="RECENT ACTIVITY"
          subtitle="Your latest reports and help requests"
        />

        <RecentActivity
          items={activityData}
          loading={activityLoading}
          error={activityError}
          onRetry={retryActivity}
        />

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
