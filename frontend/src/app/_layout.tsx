import { AppTheme, useColors } from "@/services/appTheme";
import { StatusBar } from "expo-status-bar";
import { PreferencesProvider } from "@/services/preferences";
import { InboxProvider } from "@/services/inbox";
import { Stack } from "expo-router";
import { ActivityIndicator, Button, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "../constants/colors";
import AccountGate from "../components/auth/AccountGate";
import { LockOverlay } from "../components/auth/AppLock";
import { useAccount, useSessionStartup, recordInteraction } from "../services/api";

export default function RootLayout() {
  return <AppContent />;
}

function AppContent() {
  const account = useAccount();
  const { status, message, retry } = useSessionStartup();
  if (status !== "ready") {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16, backgroundColor: COLORS.background }}>
        {status === "loading" ? (
          <>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={{ color: COLORS.white }}>Checking your saved session…</Text>
          </>
        ) : (
          <>
            <Text style={{ color: COLORS.white }}>Could not check your saved session.</Text>
            <Text style={{ color: COLORS.white, textAlign: "center", paddingHorizontal: 24 }}>
              {message}
            </Text>
            <Button title="Retry" onPress={retry} />
          </>
        )}
      </View>
    );
  }
  if (!account) return (
    <SafeAreaView edges={["top"]} style={{flex:1,backgroundColor:"#060e1e"}}>
      <StatusBar style="light" />
      <AccountGate />
      <LockOverlay />
    </SafeAreaView>
  );
  return (
    <PreferencesProvider key={account}>
      <AppTheme><SignedIn /></AppTheme>
    </PreferencesProvider>
  );
}

function SignedIn() {
  const colors = useColors();
  return (
    <SafeAreaView edges={["top"]} onTouchStart={recordInteraction} style={{flex:1,backgroundColor:colors.background}}>
      <StatusBar style={colors.light ? "dark" : "light"} />
      <InboxProvider>
        <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.background}}}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="drive" options={{title:"Drive Mode"}} />
          <Stack.Screen name="profile" options={{title:"My profile"}} />
          <Stack.Screen name="notifications" />
        </Stack>
      </InboxProvider>
      <LockOverlay />
    </SafeAreaView>
  );
}
