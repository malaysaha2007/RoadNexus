import { themedStyles, useColors } from "@/services/appTheme";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useInbox } from "@/services/inbox";

export default function Notifications() {
  const C = useColors();
  const s = useStyles();
  const {items,unread,mark,offline,refresh,checked} = useInbox();
  const [onlyUnread,setOnlyUnread] = useState(false);
  useFocusEffect(useCallback(()=>{ refresh(); },[refresh]));
  return <View style={s.page}>
    <View style={s.head}>
      <Pressable accessibilityLabel="Back to Home" hitSlop={12} onPress={()=>router.canGoBack()?router.back():router.replace("/")}>
        <Ionicons name="arrow-back" size={24} color={C.text}/>
      </Pressable>
      <Text style={s.title}>Notifications</Text>
      <Pressable accessibilityLabel="Refresh notifications" hitSlop={12} onPress={refresh}>
        <Ionicons name="refresh" size={22} color={C.cyan}/>
      </Pressable>
    </View>
    <View style={s.head}>
      {["All","Unread ("+unread+")"].map((label,i)=><Pressable key={i} accessibilityRole="button"
        accessibilityState={{selected:onlyUnread===!!i}} onPress={()=>setOnlyUnread(!!i)}
        style={[s.chip,onlyUnread===!!i && {backgroundColor:C.primaryDark}]}>
        <Text style={s.bold}>{label}</Text>
      </Pressable>)}
      {!!unread && <Pressable hitSlop={8} onPress={()=>mark(items.filter(x=>!x.is_read).map(x=>x.id))}>
        <Text style={s.link}>Mark all read</Text>
      </Pressable>}
    </View>
    {offline && <Text style={s.warn}>Couldn’t refresh. Check your connection and try again.</Text>}
    <FlatList data={onlyUnread ? items.filter(x=>!x.is_read) : items} keyExtractor={item=>item.id}
      contentContainerStyle={{gap:12,paddingBottom:36}}
      ListEmptyComponent={<Text style={s.copy}>{!checked ? (offline?"":"Checking for updates…") : onlyUnread?"You’re all caught up.":"No notifications yet."}</Text>}
      renderItem={({item})=>{
        const hazard=item.kind==="Hazard";
        const draft=item.kind==="Draft";
        return <Pressable accessibilityRole="button" onPress={()=>{
          if (!item.is_read) void mark([item.id]);
          if (draft) router.push("/report");
          if (item.kind==="Help" || item.kind==="Report") router.push("/dashboard");
        }} style={[s.card,!item.is_read && {borderColor:C.textSecondary,backgroundColor:C.surfaceLight}]}>
          <Ionicons name={hazard?"warning-outline":draft?"camera-outline":item.kind==="Help"?"hand-left-outline":"notifications-outline"}
            size={23} color={hazard?C.orange:C.cyan}/>
          <View style={{flex:1,gap:6}}>
            <Text style={s.bold}>{item.title}</Text>
            <Text style={s.copy}>{item.message}</Text>
            <Text style={s.date}>{item.kind} · {new Date(item.created_at).toLocaleString()}</Text>
          </View>
          {!item.is_read && <View accessibilityLabel="Unread" style={s.dot}/>}
        </Pressable>;
      }}/>
  </View>;
}
const useStyles=themedStyles(C => StyleSheet.create({
  page:{flex:1,backgroundColor:C.background,paddingHorizontal:20,paddingTop:20},
  head:{flexDirection:"row",gap:12,alignItems:"center",marginBottom:22,flexWrap:"wrap"},
  title:{fontSize:23,color:C.text,fontWeight:"700",flex:1},
  chip:{paddingVertical:10,paddingHorizontal:14,borderRadius:20,backgroundColor:C.surfaceLight},
  link:{fontWeight:"600",color:C.cyan},
  bold:{fontSize:15,color:C.text,fontWeight:"700"},
  copy:{color:C.textSecondary,lineHeight:20},
  date:{color:C.textSecondary,fontSize:12},
  warn:{color:C.orange,marginBottom:16},
  card:{flexDirection:"row",gap:12,borderRadius:18,padding:16,borderWidth:1,backgroundColor:C.surface,borderColor:C.border},
  dot:{backgroundColor:C.cyan,height:9,width:9,borderRadius:5,marginTop:5},
}));
