import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { RoadProvider } from "@/services/road";
import MapNavigation from "@/components/dashboard/MapNavigation";

export default function DriveScreen() {
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  return (
    <RoadProvider active={focused}>
      <MapNavigation focused={focused} />
    </RoadProvider>
  );
}
