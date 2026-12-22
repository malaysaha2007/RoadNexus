import { PreferencesProvider } from "@/services/preferences";
import { RoadProvider } from "@/services/road";
import { InboxProvider } from "@/services/inbox";
import { Stack } from "expo-router";
import { ActivityIndicator, Button, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "../constants/colors";
import AccountGate from "../components/auth/AccountGate";
import { LockOverlay } from "../components/auth/AppLock";
import { useAccount, useSessionStartup, recordInteraction } from "../services/api";

export default function RootLayout() {
  return (
    <>
      <AppContent />
      <LockOverlay />
    </>
  );
}

function AppContent() {
  const account = useAccount();
  const { status, retry } = useSessionStartup();
  if (status !== "ready") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16, backgroundColor: COLORS.background }}>
        {status === "loading" ? <ActivityIndicator color={COLORS.cyan} /> : (
          <>
            <Text style={{ color: COLORS.white }}>Could not check your saved session.</Text>
            <Button title="Retry" onPress={retry} />
          </>
        )}
      </View>
    );
  }
  return (
    <SafeAreaView edges={["top"]} onTouchStart={recordInteraction} style={{ flex: 1, backgroundColor: account ? COLORS.background : "#060e1e" }}>
      {account ? (
        <PreferencesProvider key={account}><InboxProvider>
          <RoadProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="profile" options={{ title: "My profile" }} />
              <Stack.Screen name="notifications" />
            </Stack>
          </RoadProvider>
        </InboxProvider></PreferencesProvider>
      ) : <AccountGate />}
    </SafeAreaView>
  );
}

