import { Ionicons } from "@expo/vector-icons";

export type HelpCategoryId =
  | "accident"
  | "fuel"
  | "breakdown"
  | "fire"
  | "personal_safety"
  | "other";

export type HelpIcon = keyof typeof Ionicons.glyphMap;

export interface HelpCategory {
  id: HelpCategoryId;
  title: string;
  description: string;
  icon: HelpIcon;
}
