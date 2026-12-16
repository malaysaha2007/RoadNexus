import { View, StyleSheet } from "react-native";

import RoadEventCard from "./RoadEventCard";

import { ROAD_EVENTS } from "../../constants/dashboardData";

export default function RoadEventsSection() {
  return (
    <View style={styles.container}>
      {ROAD_EVENTS.map((event) => (
        <RoadEventCard
          key={event.id}
          event={event}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 4,
  },
});
