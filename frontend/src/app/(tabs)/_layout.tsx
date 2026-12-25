import { useColors } from "@/services/appTheme";
import { DraftProvider, Drafts } from "@/services/drafts";
import { useContext } from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function AppTabs() {
  return <DraftProvider><Navigation /></DraftProvider>;
}

function Navigation() {
  const colors=useColors();
  const {rows} = useContext(Drafts);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.highlight,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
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
            <Ionicons name="home-outline" size={size} color={typeof color === "string" ? color : colors.textSecondary} />
          ),
        }}
      />

      <Tabs.Screen
        name="report"
        options={{
          title: "Report",
          tabBarBadge: rows.length || undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="warning-outline" size={size} color={typeof color === "string" ? color : colors.textSecondary} />
          ),
        }}
      />

      <Tabs.Screen
        name="help"
        options={{
          title: "Help",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="help-circle-outline" size={size} color={typeof color === "string" ? color : colors.textSecondary} />
          ),
        }}
      />

      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" size={size} color={typeof color === "string" ? color : colors.textSecondary} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={typeof color === "string" ? color : colors.textSecondary} />
          ),
        }}
      />
    </Tabs>
  );
}
