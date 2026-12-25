import { themedStyles, useColors } from "@/services/appTheme";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useAccount, useRecord } from "../services/api";
import { initialProfile, type StoredProfile } from "../types/profile";
import AccountGate from "../components/auth/AccountGate";
import { LinkButton, useFormStyles } from "../components/auth/FormUI";
import RoadHeader from "../components/auth/RoadHeader";

function Detail({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  const s = useFormStyles();
  return <View style={{ gap: 4 }}>
    <Text style={s.copy}>{label}</Text>
    <Text selectable style={styles.value}>{value || "Not provided"}</Text>
  </View>;
}

function back() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

export default function ProfileScreen() {
  const COLORS = useColors();
  const styles = useStyles();
  const s = useFormStyles();
  const email = useAccount();
  const { data, setData, error, retry } = useRecord<StoredProfile | null>("/profile");
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  useFocusEffect(useCallback(() => () => {
    setEditing(false);
    setSaved(false);
  }, []));

  if (!email || data === undefined || error) {
    return <View style={[s.screen, { justifyContent: "center" }]}>
      {error ? <LinkButton title="Could not load profile. Retry" onPress={retry}/> : <ActivityIndicator/>}
      <LinkButton title="Back" onPress={back}/>
    </View>;
  }

  const profile = initialProfile(email, data);
  if (editing) {
    return <AccountGate initial={profile} onCancel={() => setEditing(false)}
      onSaved={updated => {
        setData(updated);
        setEditing(false);
        setSaved(true);
      }}/>;
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
      <View style={s.card}>
        <RoadHeader compact/>
        <View style={s.body}>
          <View style={styles.toolbar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={8} style={s.row}>
              <Ionicons name="arrow-back" size={22} color={COLORS.text}/>
              <Text style={styles.heading}>My profile</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[s.chip, s.row]} onPress={() => {
              setSaved(false);
              setEditing(true);
            }}>
              <Ionicons name="pencil-outline" size={16} color={COLORS.cyan}/>
              <Text style={s.link}>Edit</Text>
            </Pressable>
          </View>
          {saved && <Text accessibilityRole="alert" style={s.link}>Profile updated successfully</Text>}
          <View style={s.box}>
            <View style={s.row}>
              {profile.photo
                ? <Image accessibilityLabel="Profile photo" source={{ uri: "data:image/jpeg;base64," + profile.photo }} style={s.avatar}/>
                : <View style={s.avatar}><Ionicons name="person-outline" size={30} color={COLORS.cyan}/></View>}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.heading}>{data?.name || "Name not provided"}</Text>
                <Text selectable style={s.copy}>{email}</Text>
              </View>
            </View>
            <Detail label="Personal phone" value={profile.phone}/>
          </View>
          <View style={s.box}>
            <Text style={s.hint}>VEHICLE</Text>
            <Detail label="Type" value={profile.vehicleType}/>
            <Detail label="Vehicle name" value={profile.vehicleName}/>
            <Detail label="Registration number" value={profile.vehicleNumber}/>
            <Detail label="Color" value={profile.vehicleColor}/>
          </View>
          <View style={s.box}>
            <Text style={s.hint}>EMERGENCY CONTACTS</Text>
            {profile.contacts.map((contact, index) => (
              <View key={index} style={styles.contact}>
                <Text style={s.copy}>{index ? "Contact " + (index + 1) : "Primary contact"}</Text>
                {!!contact.name && <Text style={styles.value}>{contact.name}</Text>}
              {!!contact.phone && <Text selectable style={styles.value}>{contact.phone}</Text>}
                {!!contact.email && <Text selectable style={styles.value}>{contact.email}</Text>}
                {!contact.phone && !contact.email && <Text style={styles.value}>Not provided</Text>}
              </View>
            ))}
          </View>
          <View style={s.box}>
            <Text style={s.hint}>ADDRESSES</Text>
            <Detail label="Permanent address" value={profile.permanentAddress}/>
            <Detail label="Temporary address" value={profile.temporaryAddress}/>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  heading: { fontSize: 20, fontWeight: "700", color: COLORS.text },
  value: { fontSize: 16, lineHeight: 23, color: COLORS.text },
  contact: { gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
}));
