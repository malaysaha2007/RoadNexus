import { View, StyleSheet } from "react-native";

import OverviewCard from "./OverviewCard";

import { OVERVIEW_ITEMS } from "../../constants/dashboardData";

export default function OverviewGrid() {
  return (
    <View style={styles.container}>
      {OVERVIEW_ITEMS.map((item) => (
        <View key={item.title} style={styles.item}>
          <OverviewCard item={item} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
    rowGap: 10,
  },
  item: {
    width: "50%",
    paddingHorizontal: 5,
  },
});
