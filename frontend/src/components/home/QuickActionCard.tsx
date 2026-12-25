import { themedStyles, useColors } from "@/services/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { QuickAction } from "../../types/home";

interface Props {
  action: QuickAction;
}

export default function QuickActionCard({ action }: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${action.title}. ${action.description}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: COLORS.original ? action.color : COLORS.tint },
        pressed && styles.pressed,
      ]}
      onPress={() => router.push(action.route)}
    >
      <View style={styles.top}>
        <View style={styles.iconWrap}>
          <Ionicons name={action.icon} size={23} color={COLORS.text} />
        </View>
        <Ionicons name="arrow-forward-outline" size={18} color={COLORS.original ? COLORS.text : COLORS.textSecondary} />
      </View>

      <View>
        <Text style={styles.title}>{action.title}</Text>
        <Text style={styles.description}>{action.description}</Text>
      </View>
    </Pressable>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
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
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  description: {
    color: COLORS.original ? COLORS.text : COLORS.textSecondary,
    fontSize: 10,
    marginTop: 6,
    lineHeight: 15,
  },
}));
