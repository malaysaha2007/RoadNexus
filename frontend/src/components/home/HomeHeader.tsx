
import { Image, View, Text, Pressable, StyleSheet } from "react-native";
import { useInbox } from "@/services/inbox";
import { router } from "expo-router";
import type { StoredProfile } from "../../types/profile";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";

export default function HomeHeader({ profile }: { profile?: StoredProfile | null }) {
  const {unread} = useInbox();
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <View style={styles.logo}>
          <Ionicons
            name="shield-checkmark"
            size={23}
            color={COLORS.white}
          />
        </View>

        <Text style={styles.brand}>RoadNexus</Text>
        <Pressable accessibilityLabel={"Notifications, "+unread+" unread"} accessibilityRole="button"
          onPress={()=>router.push("/notifications")} style={[styles.notification,{marginLeft:"auto"}]}>
          <Ionicons name="notifications-outline" size={24} color={COLORS.white}/>
          {unread>0 && <View style={{position:"absolute",right:-5,top:-5,borderRadius:11,backgroundColor:"#da3859",
            minWidth:21,height:21,paddingHorizontal:4,alignItems:"center",justifyContent:"center"}}>
            <Text style={{fontWeight:"800",fontSize:11,color:"white"}}>{unread>99?"99+":unread}</Text>
          </View>}
        </Pressable>
      </View>

      <View style={styles.bottom}>
        <View style={{flex:1}}>
          <Text numberOfLines={1} style={styles.greeting}>{profile?.name ? "Hi, " + profile.name : "Welcome back"}</Text>
          <Text style={styles.subtitle}>
            Your journey, connected and protected.
          </Text>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={()=>router.push("/profile")} style={styles.notification}>
          {profile?.photo ? <Image style={styles.notification} source={{uri:"data:image/jpeg;base64,"+profile.photo}}/> : <Ionicons
            name="person-outline"
            size={23}
            color={COLORS.white}
          />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 28,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 25,
  },
  logo: {
    height: 40,
    width: 40,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  brand: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  notification: {
    height: 46,
    width: 46,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
});
