import { View, StyleSheet } from "react-native";

import { HELP_CATEGORIES } from "../../constants/helpData";
import { HelpCategoryId } from "../../types/help";
import HelpCategoryCard from "./HelpCategoryCard";

interface Props {
  selectedCategory: HelpCategoryId | null;
  onSelect: (id: HelpCategoryId) => void;
}

export default function HelpCategoryGrid({
  selectedCategory,
  onSelect,
}: Props) {
  return (
    <View style={styles.grid}>
      {HELP_CATEGORIES.map((category) => (
        <HelpCategoryCard
          key={category.id}
          category={category}
          selected={selectedCategory === category.id}
          onPress={() => onSelect(category.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
});
