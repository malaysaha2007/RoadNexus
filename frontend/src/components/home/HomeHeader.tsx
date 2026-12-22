import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

import type { StoredProfile } from "@/types/profile";
import { router } from "expo-router";
import { useInbox } from "@/services/inbox";

export default function HomeHeader({profile}:{profile?:StoredProfile|null}) {
  const {unread} = useInbox();
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.brandIdentity}>
          <View style={styles.logo}>
            <Ionicons name="shield-checkmark" size={25} color={COLORS.white} />
          </View>
          <View>
            <Text style={styles.brand}>RoadNexus</Text>
            <Text style={styles.tagline}>CONNECTED ROAD SAFETY</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Notifications, "+unread+" unread"}
          onPress={()=>router.push("/notifications")}
          style={({ pressed }) => [styles.notification, pressed && styles.pressed]}
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.white} />
          {!!unread && <Text style={styles.count}>{unread>99?"99+":unread}</Text>}
        </Pressable>
      </View>

      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <View style={[styles.welcomeBlock,{flex:1}]}>
          <Text style={styles.eyebrow}>YOUR ROAD SAFETY COMPANION</Text>
          <Text style={styles.greeting} numberOfLines={1}>{profile?.name ? "Hi, "+profile.name : "Welcome back"}</Text>
          <Text style={styles.subtitle}>Stay aware. Share hazards. Help make every journey safer.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={()=>router.push("/profile")} style={styles.notification}>
          {profile?.photo ? <Image style={styles.notification} source={{uri:"data:image/jpeg;base64,"+profile.photo}}/> :
            <Ionicons name="person-outline" size={22} color={COLORS.white}/>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  count: {position:"absolute",top:-6,right:-5,minWidth:21,paddingHorizontal:4,lineHeight:21,textAlign:"center",
    backgroundColor:"#da3859",borderRadius:11,color:"white",fontWeight:"700",fontSize:11},
  container: {
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 27,
  },
  brandIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 0.1,
  },
  tagline: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.35,
    marginTop: 3,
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
  eyebrow: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  greeting: {
    color: COLORS.white,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    maxWidth: 310,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
});
