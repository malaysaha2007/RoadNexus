import { DraftProvider, Drafts } from "@/services/drafts";
import { useContext } from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function AppTabs() {
  return <DraftProvider><Navigation /></DraftProvider>;
}

function Navigation() {
  const {rows} = useContext(Drafts);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#2563EB",
        tabBarInactiveTintColor: "#64748B",
        tabBarStyle: {
          height: 65,
          paddingBottom: 8,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={typeof color === "string" ? color : "#64748B"} />
          ),
        }}
      />

      <Tabs.Screen
        name="report"
        options={{
          title: "Report",
          tabBarBadge: rows.length || undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="warning-outline" size={size} color={typeof color === "string" ? color : "#64748B"} />
          ),
        }}
      />

      <Tabs.Screen
        name="help"
        options={{
          title: "Help",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="help-circle-outline" size={size} color={typeof color === "string" ? color : "#64748B"} />
          ),
        }}
      />

      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarActiveTintColor: "#38BDF8",
          tabBarInactiveTintColor: "#A6B8D2",
          tabBarStyle: {
            backgroundColor: "#151F32",
            borderColor: "#2A3952",
            borderWidth: 1,
            borderRadius: 24,
            marginHorizontal: 10,
            marginBottom: 8,
            height: 66,
            paddingTop: 6,
            paddingBottom: 8,
            elevation: 6,
          },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" size={size} color={typeof color === "string" ? color : "#64748B"} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={typeof color === "string" ? color : "#64748B"} />
          ),
        }}
      />
    </Tabs>
  );
}
