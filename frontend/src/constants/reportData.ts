import { IncidentOption } from "../types/report";

export const INCIDENT_TYPES: IncidentOption[] = [
  {
    title: "Pothole",
    icon: "alert-circle-outline",
    description: "Damaged or uneven road",
  },
  {
    title: "Accident",
    icon: "car-outline",
    description: "Vehicle accident",
  },
  {
    title: "Roadblock",
    icon: "remove-circle-outline",
    description: "Blocked road",
  },
  {
    title: "Traffic Jam",
    icon: "car-sport-outline",
    description: "Heavy traffic",
  },
  {
    title: "Vehicle Breakdown",
    icon: "construct-outline",
    description: "Broken-down vehicle",
  },
  { title:"Debris", icon:"cube-outline", description:"Objects on the road" },
  { title:"Fire / Smoke", icon:"flame-outline", description:"Possible fire hazard" },
  {
    title: "Other Hazard",
    icon: "warning-outline",
    description: "Other road hazards",
  },
];
