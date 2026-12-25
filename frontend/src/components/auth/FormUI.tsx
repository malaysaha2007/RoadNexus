import { themedStyles, useColors } from "@/services/appTheme";
import { useState } from "react";
import { Pressable, Text, TextInput, View, StyleSheet, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function Field({ label, icon, ...props }: TextInputProps & {
  label: string; icon: keyof typeof Ionicons.glyphMap;
}) {
  const COLORS = useColors();
  const s = useFormStyles();
  const [focused, focus] = useState(false);
  return <View style={{gap:7}}>
    <Text style={s.label}>{label}</Text>
    <View style={[s.field, focused && {borderColor:COLORS.cyan}, props.editable === false && {opacity:0.65}]}>
      <Ionicons name={icon} color={focused ? COLORS.cyan : COLORS.textSecondary} size={19}/>
      <TextInput accessibilityLabel={label} placeholderTextColor={COLORS.textSecondary} autoCorrect={false}
        autoCapitalize="none" onFocus={() => focus(true)} onBlur={() => focus(false)}
        {...props} style={[s.input, props.multiline && {minHeight:84, textAlignVertical:"top"}, props.style]}/>
    </View>
  </View>;
}

export function LinkButton({ title, onPress, disabled }: {title:string; onPress:()=>void; disabled?:boolean}) {
  const s = useFormStyles();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed}) => ({opacity: pressed || disabled ? 0.65 : 1, minHeight:44, justifyContent:"center"})}>
    <Text style={s.link}>{title}</Text>
  </Pressable>;
}

export const useFormStyles = themedStyles(COLORS => StyleSheet.create({
  screen:{flex:1, backgroundColor:COLORS.background},
  page:{flexGrow:1, justifyContent:"center", paddingHorizontal:14, paddingVertical:28},
  card:{width:"100%", maxWidth:510, alignSelf:"center", borderRadius:26, overflow:"hidden",
    backgroundColor:COLORS.surface, borderColor:COLORS.border, borderWidth:1},
  body:{padding:21, gap:16},
  row:{flexDirection:"row", alignItems:"center", gap:10},
  tabs:{flexDirection:"row", backgroundColor:COLORS.background, padding:4, borderRadius:15},
  tab:{flex:1, alignItems:"center", justifyContent:"center", minHeight:44, borderRadius:11},
  title:{fontSize:27, letterSpacing:-0.8, fontWeight:"800", color:COLORS.text},
  copy:{color:COLORS.textSecondary, fontSize:14, lineHeight:21},
  label:{fontSize:14, color:COLORS.text,fontWeight:"600"},
  field:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:COLORS.background,paddingHorizontal:14,
    borderRadius:14,borderColor:COLORS.border,borderWidth:1},
  input:{color:COLORS.text, fontSize:16, minHeight:50, paddingVertical:13, flex:1, minWidth:0},
  action:{borderRadius:15, minHeight:54, backgroundColor:COLORS.cyan, flexDirection:"row", gap:10,
    alignItems:"center",justifyContent:"center"},
  actionText:{fontWeight:"800", fontSize:16,color:COLORS.onAccent},
  link:{color:COLORS.cyan, fontWeight:"600",textAlign:"center"},
  hint:{color:COLORS.cyan, fontSize:12, fontWeight:"700", letterSpacing:1.3},
  alert:{backgroundColor:COLORS.surface,color:COLORS.orange,padding:13,lineHeight:20,borderRadius:12},
  chip:{borderRadius:12,borderWidth:1,borderColor:COLORS.border,paddingHorizontal:14,minHeight:44,justifyContent:"center"},
  box:{borderRadius:18,padding:14,borderWidth:1,borderColor:COLORS.border,gap:12},
  avatar:{height:70,width:70,borderRadius:35,alignItems:"center",justifyContent:"center",backgroundColor:COLORS.surfaceLight},
}));
