import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function HomeHeader() {
  const showNotifications = () => {
    Alert.alert(
      "Notifications",
      "You are all caught up. RoadNexus notifications will appear here when the alert service is connected.",
      [{ text: "Got it", style: "default" }],
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.brandIdentity}>
          <View style={styles.logo}>
            <Ionicons name="shield-checkmark" size={25} color={COLORS.white} />
          </View>
          <View>
            <Text style={styles.brand}>RoadNexus</Text>
            <Text style={styles.tagline}>CONNECTED ROAD SAFETY</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open notifications"
          onPress={showNotifications}
          style={({ pressed }) => [styles.notification, pressed && styles.pressed]}
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.white} />
        </Pressable>
      </View>

      <View style={styles.welcomeBlock}>
        <Text style={styles.eyebrow}>YOUR ROAD SAFETY COMPANION</Text>
        <Text style={styles.greeting}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Stay aware. Share hazards. Help make every journey safer.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 27,
  },
  brandIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 0.1,
  },
  tagline: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.35,
    marginTop: 3,
  },
  notification: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeBlock: {
    gap: 7,
  },
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  greeting: {
    color: COLORS.white,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    maxWidth: 310,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
});
