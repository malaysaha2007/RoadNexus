import { useState } from "react";
import { Pressable, Text, TextInput, View, StyleSheet, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function Field({ label, icon, ...props }: TextInputProps & {
  label: string; icon: keyof typeof Ionicons.glyphMap;
}) {
  const [focused, focus] = useState(false);
  return <View style={{gap:7}}>
    <Text style={s.label}>{label}</Text>
    <View style={[s.field, focused && {borderColor:"#61e3e4"}, props.editable === false && {opacity:0.65}]}>
      <Ionicons name={icon} color={focused ? "#61e3e4" : "#92a7cb"} size={19}/>
      <TextInput accessibilityLabel={label} placeholderTextColor="#8092b1" autoCorrect={false}
        autoCapitalize="none" onFocus={() => focus(true)} onBlur={() => focus(false)}
        {...props} style={[s.input, props.multiline && {minHeight:84, textAlignVertical:"top"}, props.style]}/>
    </View>
  </View>;
}

export function LinkButton({ title, onPress, disabled }: {title:string; onPress:()=>void; disabled?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed}) => ({opacity: pressed || disabled ? 0.65 : 1, minHeight:44, justifyContent:"center"})}>
    <Text style={s.link}>{title}</Text>
  </Pressable>;
}

export const s = StyleSheet.create({
  screen:{flex:1, backgroundColor:"#060e1e"},
  page:{flexGrow:1, justifyContent:"center", paddingHorizontal:14, paddingVertical:28},
  card:{width:"100%", maxWidth:510, alignSelf:"center", borderRadius:26, overflow:"hidden",
    backgroundColor:"#101d34", borderColor:"#293d60", borderWidth:1},
  body:{padding:21, gap:16},
  row:{flexDirection:"row", alignItems:"center", gap:10},
  tabs:{flexDirection:"row", backgroundColor:"#081326", padding:4, borderRadius:15},
  tab:{flex:1, alignItems:"center", justifyContent:"center", minHeight:44, borderRadius:11},
  title:{fontSize:27, letterSpacing:-0.8, fontWeight:"800", color:"#f6f9ff"},
  copy:{color:"#afc0db", fontSize:14, lineHeight:21},
  label:{fontSize:14, color:"#e5edff",fontWeight:"600"},
  field:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:"#0a1529",paddingHorizontal:14,
    borderRadius:14,borderColor:"#304466",borderWidth:1},
  input:{color:"white", fontSize:16, minHeight:50, paddingVertical:13, flex:1, minWidth:0},
  action:{borderRadius:15, minHeight:54, backgroundColor:"#72e7e1", flexDirection:"row", gap:10,
    alignItems:"center",justifyContent:"center"},
  actionText:{fontWeight:"800", fontSize:16,color:"#071730"},
  link:{color:"#76e5e4", fontWeight:"600",textAlign:"center"},
  hint:{color:"#79e6e3", fontSize:12, fontWeight:"700", letterSpacing:1.3},
  alert:{backgroundColor:"#352938",color:"#ffd4bb",padding:13,lineHeight:20,borderRadius:12},
  chip:{borderRadius:12,borderWidth:1,borderColor:"#334a6b",paddingHorizontal:14,minHeight:44,justifyContent:"center"},
  box:{borderRadius:18,padding:14,borderWidth:1,borderColor:"#2d4162",gap:12},
  avatar:{height:70,width:70,borderRadius:35,alignItems:"center",justifyContent:"center",backgroundColor:"#203b58"},
});
