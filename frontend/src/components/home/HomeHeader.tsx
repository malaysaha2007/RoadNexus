
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function HomeHeader() {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <View style={styles.logo}>
          <Ionicons
            name="shield-checkmark"
            size={23}
            color={COLORS.white}
          />
        </View>

        <Text style={styles.brand}>RoadNexus</Text>
      </View>

      <View style={styles.bottom}>
        <View>
          <Text style={styles.greeting}>Welcome back</Text>
          <Text style={styles.subtitle}>
            Your journey, connected and protected.
          </Text>
        </View>

        <Pressable style={styles.notification}>
          <Ionicons
            name="notifications-outline"
            size={23}
            color={COLORS.white}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 28,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 25,
  },
  logo: {
    height: 40,
    width: 40,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  brand: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  notification: {
    height: 46,
    width: 46,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
});
