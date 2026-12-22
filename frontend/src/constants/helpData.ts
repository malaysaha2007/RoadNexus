import { HelpCategory } from "../types/help";

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: "accident",
    title: "Accident / Medical",
    description: "Accident or medical assistance required",
    icon: "medkit-outline",
  },
  {
    id: "fuel",
    title: "Fuel Emergency",
    description: "Vehicle running out of fuel",
    icon: "water-outline",
  },
  {
    id: "breakdown",
    title: "Roadside assistance",
    description: "Breakdown, flat tyre or vehicle trouble",
    icon: "car-outline",
  },
  {
    id: "fire",
    title: "Fire Emergency",
    description: "Fire or smoke from a vehicle",
    icon: "flame-outline",
  },
  {
    id: "personal_safety",
    title: "Police / personal safety",
    description: "Immediate personal safety concern",
    icon: "shield-checkmark-outline",
  },
  {
    id: "other",
    title: "Other Emergency",
    description: "Any other assistance required",
    icon: "help-circle-outline",
  },
];
