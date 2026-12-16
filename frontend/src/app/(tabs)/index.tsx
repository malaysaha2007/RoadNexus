
import { View, ScrollView, StyleSheet, StatusBar } from "react-native";

import { COLORS } from "@/constants/colors";
import { QUICK_ACTIONS } from "@/constants/homeData";
import { useRecord } from "@/services/api";
import type { StoredProfile } from "@/types/profile";

import HomeHeader from "@/components/home/HomeHeader";
import SectionHeader from "@/components/home/SectionHeader";
import VehicleCard from "@/components/home/VehicleCard";
import SafetyAlertCard from "@/components/home/SafetyAlertCard";
import QuickActionCard from "@/components/home/QuickActionCard";
import NetworkCard from "@/components/home/NetworkCard";

export default function HomeScreen() {
  const { data, error } = useRecord<StoredProfile | null>("/profile");
  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <HomeHeader profile={data} />

        <SectionHeader
          title="YOUR VEHICLE"
          subtitle="Vehicle information and live status"
        />
        <VehicleCard data={data} error={error} />

        <SectionHeader
          title="ROAD SAFETY"
          subtitle="Stay informed about nearby hazards"
        />
        <SafetyAlertCard />

        <SectionHeader
          title="QUICK ACTIONS"
          subtitle="Get assistance whenever you need it"
        />

        <View style={styles.actions}>
          {QUICK_ACTIONS.map((action) => (
            <QuickActionCard
              key={action.title}
              action={action}
            />
          ))}
        </View>

        <SectionHeader
          title="V2V NETWORK"
          subtitle="Connected vehicle ecosystem"
        />
        <NetworkCard />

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
    paddingTop: 18,
    paddingBottom: 35,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 25,
  },
  footer: {
    height: 20,
  },
});
