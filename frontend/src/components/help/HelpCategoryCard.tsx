import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";
import { HelpCategory } from "../../types/help";

interface Props {
  category: HelpCategory;
  selected: boolean;
  onPress: () => void;
}

export default function HelpCategoryCard({
  category,
  selected,
  onPress,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selectedCard,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconContainer, selected && styles.selectedIcon]}>
        <Ionicons
          name={category.icon}
          size={23}
          color={selected ? COLORS.cyan : COLORS.textSecondary}
        />
      </View>

      <Text style={styles.title}>{category.title}</Text>

      <Text style={styles.description}>
        {category.description}
      </Text>

      {selected && (
        <View style={styles.check}>
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={COLORS.cyan}
          />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "48%",
    minHeight: 125,
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
    position: "relative",
  },

  selectedCard: {
    backgroundColor: "#122C4B",
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },

  pressed: {
    opacity: 0.8,
  },

  iconContainer: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 11,
  },

  selectedIcon: {
    backgroundColor: "#173E63",
  },

  title: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: 9,
    lineHeight: 14,
    marginTop: 5,
    paddingRight: 3,
  },

  check: {
    position: "absolute",
    top: 10,
    right: 10,
  },
});
