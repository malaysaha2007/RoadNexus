
import { Ionicons } from "@expo/vector-icons";

export type HomeIcon =
  keyof typeof Ionicons.glyphMap;

export interface VehicleMetric {
  icon: HomeIcon;
  label: string;
  value: string;
  unit: string;
}

export interface QuickAction {
  title: string;
  description: string;
  icon: HomeIcon;
  route: "/report" | "/help";
  color: string;
}
