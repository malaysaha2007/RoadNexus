import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../constants/colors";
import type { QuickAction } from "../../types/home";

interface Props {
  action: QuickAction;
}

export default function QuickActionCard({ action }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${action.title}. ${action.description}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: action.color },
        pressed && styles.pressed,
      ]}
      onPress={() => router.push(action.route)}
    >
      <View style={styles.top}>
        <View style={styles.iconWrap}>
          <Ionicons name={action.icon} size={23} color={COLORS.white} />
        </View>
        <Ionicons name="arrow-forward-outline" size={18} color="#DCEBFF" />
      </View>

      <View>
        <Text style={styles.title}>{action.title}</Text>
        <Text style={styles.description}>{action.description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 154,
    borderRadius: 19,
    padding: 15,
    justifyContent: "space-between",
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.13)",
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  description: {
    color: "#DCEBFF",
    fontSize: 10,
    marginTop: 6,
    lineHeight: 15,
  },
});
