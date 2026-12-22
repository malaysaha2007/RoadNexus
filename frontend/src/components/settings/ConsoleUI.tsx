import { useColorScheme, Pressable, Switch, Text, View } from "react-native";
import type { ReactNode } from "react";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { usePreferences, type Preferences } from "@/services/preferences";

export function usePalette() {
  const {data} = usePreferences();
  const system = useColorScheme();
  const light = data.appearance === "Light" || (data.appearance === "System" && system === "light");
  return light ? {bg:"#EDF1F2",card:"#FFFFFF",line:"#DAE2E4",text:"#101B25",muted:"#536570",accent:"#116F62",tint:"#DFF2EC",warn:"#80541D",red:"#AA313D",light}
    : {bg:"#10151D",card:"#1B2430",line:"#303D49",text:"#F2F5F6",muted:"#ABB8C4",accent:"#5BD6B7",tint:"#203D3B",warn:"#E6AD63",red:"#EF7575",light};
}
export function Label({children,small=false,bold=false,color}:{children:ReactNode;small?:boolean;bold?:boolean;color?:string}) {
  const p=usePalette();
  return <Text style={{color:color || (small?p.muted:p.text),fontSize:small?13:16,lineHeight:small?19:23,fontWeight:bold?"700":"400"}}>{children}</Text>;
}
export function Group({title,children}:{title:string;children:ReactNode}) {
  const p=usePalette();
  return <View style={{gap:9}}><Text style={{color:p.muted,fontWeight:"700",letterSpacing:1.7,fontSize:10}}>{title.toUpperCase()}</Text>
    <View style={{backgroundColor:p.card,borderColor:p.line,borderWidth:1,borderRadius:18,paddingHorizontal:16}}>{children}</View></View>;
}
export function Row({title,detail,onPress,trailing,danger=false,icon}:{title:string;detail?:string;onPress?:()=>void;trailing?:ReactNode;danger?:boolean;icon?:ReactNode}) {
  const p=usePalette();
  const content=<>{icon}<View style={{flex:1,gap:2}}><Label bold color={danger?p.red:undefined}>{title}</Label>{!!detail && <Label small>{detail}</Label>}</View>{trailing ?? (onPress && <ChevronRight size={17} color={p.muted}/>)}</>;
  const style={flexDirection:"row" as const,alignItems:"center" as const,gap:12,minHeight:53,paddingVertical:12,borderBottomWidth:0.5,borderColor:p.line};
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[style,{opacity:pressed?.6:1}]}>{content}</Pressable>:<View style={style}>{content}</View>;
}
type BoolKey = {[K in keyof Preferences]:Preferences[K] extends boolean ? K:never}[keyof Preferences];
export function Toggle({field,title,detail}:{field:BoolKey;title:string;detail?:string}) {
  const {data,change,status}=usePreferences();
  return <Row title={title} detail={detail} trailing={<Switch accessibilityLabel={title} value={data[field]} disabled={status!=="ready"} trackColor={{true:"#35BCA4",false:"#66737E"}} onValueChange={v=>void change(field,v)}/>}/>;
}
export function Choice({title,field,options}:{title:string;field:"appearance"|"mapAppearance"|"hazardDistance"|"units";options:(string|number)[]}) {
  const p=usePalette(),{data,change,status}=usePreferences();
  return <View style={{paddingVertical:14,gap:10}}><Label bold>{title}</Label><View style={{flexDirection:"row",gap:6}}>
    {options.map(v=>{const active=data[field]===v;return <Pressable key={v} accessibilityRole="radio" accessibilityState={{checked:active}} disabled={status!=="ready"} onPress={()=>void change(field,v)} style={{flex:1,alignItems:"center",justifyContent:"center",minHeight:44,borderRadius:10,backgroundColor:active?p.tint:p.bg,borderWidth:1,borderColor:active?p.accent:p.line}}>
      <Label small bold color={active?p.accent:p.muted}>{typeof v==="number"?(v===500?"500 m":v/1000+" km"):v}</Label></Pressable>;})}</View></View>;
}
export function Metrics({items}:{items:[string,string][]}) {
 const p=usePalette();return <View style={{flexDirection:"row",gap:7,paddingVertical:14,flexWrap:"wrap"}}>{items.map(([label,value])=><View key={label} style={{flexGrow:1,minWidth:75,gap:5}}>
 <Label small>{label}</Label><Label small bold color={["Active","Online"].includes(value)?p.accent:value==="Offline"?p.warn:p.text}>{value}</Label></View>)}</View>;
}
