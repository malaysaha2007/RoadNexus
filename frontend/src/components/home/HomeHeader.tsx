import { themedStyles, useColors } from "@/services/appTheme";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { StoredProfile } from "@/types/profile";
import { router } from "expo-router";
import { useInbox } from "@/services/inbox";

export default function HomeHeader({profile}:{profile?:StoredProfile|null}) {
  const COLORS = useColors();
  const styles = useStyles();
  const {unread} = useInbox();
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.brandIdentity}>
          <View style={styles.logo}>
            <Ionicons name="shield-checkmark" size={25} color={COLORS.text} />
          </View>
          <View style={{flexShrink:1}}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.brand}>RoadNexus</Text>
          </View>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Open Drive Mode"
          onPress={() => router.push("/drive")}
          style={({ pressed }) => [styles.drive, pressed && styles.pressed]}>
          <Ionicons name="navigate" size={18} color={COLORS.background} />
          <Text style={styles.driveLabel}>Drive Mode</Text>
        </Pressable>
      </View>

      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <View style={[styles.welcomeBlock,{flex:1}]}>
          <Text style={styles.greeting} numberOfLines={1}>{profile?.name ? "Hi, "+profile.name : "Welcome back"}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Notifications, "+unread+" unread"}
          onPress={()=>router.push("/notifications")}
          style={({ pressed }) => [styles.notification, pressed && styles.pressed]}
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.text} />
          {!!unread && <Text style={styles.count}>{unread>99?"99+":unread}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={()=>router.push("/profile")} style={styles.notification}>
          {profile?.photo ? <Image style={styles.notification} source={{uri:"data:image/jpeg;base64,"+profile.photo}}/> :
            <Ionicons name="person-outline" size={22} color={COLORS.text}/>}
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  count: {position:"absolute",top:-6,right:-5,minWidth:21,paddingHorizontal:4,lineHeight:21,textAlign:"center",
    backgroundColor:"#da3859",borderRadius:11,color:COLORS.onSolid,fontWeight:"700",fontSize:11},
  container: {
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  drive: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingHorizontal: 14, minHeight: 46, borderRadius: 24,
    backgroundColor: COLORS.cyan,
  },
  driveLabel: { fontSize: 14, fontWeight: "800", color: COLORS.background },
  brandIdentity: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0.1,
  },
  notification: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeBlock: {
    gap: 7,
  },
  greeting: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
}));
