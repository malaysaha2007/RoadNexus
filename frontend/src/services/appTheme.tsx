import { createContext, useContext, type ReactNode } from "react";
import { COLORS } from "@/constants/colors";
import { usePreferences } from "@/services/preferences";

// System is the original RoadNexus navy palette, independent of OS appearance.
const system = {
  ...COLORS, text:COLORS.white, original:true, light:false, tint:"#103447", warningSurface:"#382F20",
  dangerSurface:"#321D27", successSurface:"#15372F", onSolid:"#FFFFFF",
  highlight:"#38BDF8", onAccent:"#071126",
};
const dark = {
  ...system, original:false, background:"#10151D", surface:"#1B2430", surfaceLight:"#25313E",
  border:"#303D49", text:"#F2F5F6", textSecondary:"#ABB8C4",
  cyan:"#5BD6B7", primary:"#245C53", primaryDark:"#245C53", tint:"#203D3B",
  orange:"#E6AD63", red:"#EF7575", green:"#70DBA6", highlight:"#5BD6B7",
  onAccent:"#10151D",
};
const light = {
  ...system, original:false, light:true, background:"#EDF1F2", surface:"#FFFFFF", surfaceLight:"#F3F6F7",
  border:"#DAE2E4", text:"#101B25", textSecondary:"#536570",
  cyan:"#116F62", primary:"#B9E6D9", primaryDark:"#B9E6D9", tint:"#DFF2EC",
  orange:"#80541D", red:"#AA313D", green:"#17634A", highlight:"#116F62",
  dangerSurface:"#FCE7EA", warningSurface:"#FFF1D9", successSurface:"#DFF2EC",
  onAccent:"#FFFFFF",
};

type Colors = typeof system;
const Theme = createContext<Colors>(system);
export function AppTheme({children}:{children:ReactNode}) {
  const {data:{appearance}} = usePreferences();
  const colors = appearance==="Light" ? light : appearance==="Dark" ? dark : system;
  return <Theme.Provider value={colors}>{children}</Theme.Provider>;
}
export function useColors() {
  return useContext(Theme);
}

// Build each screen's stylesheet only once for each palette it displays.
export function themedStyles<T extends object>(build:(colors:Colors)=>T) {
  const cache = new Map<Colors,T>();
  return function useStyles() {
    const colors = useColors();
    let styles = cache.get(colors);
    if (!styles) {
      styles = build(colors);
      cache.set(colors,styles);
    }
    return styles;
  };
}
