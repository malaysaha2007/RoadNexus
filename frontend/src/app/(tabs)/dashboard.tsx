import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
} from "react-native";

import { COLORS } from "@/constants/colors";
import { useRecord } from "@/services/api";
import DashboardHeader from "@/components/dashboard/DashboardHeader";

type Entry = {
  id: number;
  kind: string;
  title: string;
  created: string;
  description: string;
  files: number;
  latitude: number;
  longitude: number;
};

export default function DashboardScreen() {
  const { data, error, retry } = useRecord<Entry[]>("/activity");
  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <DashboardHeader />

        <View style={styles.demoNotice}>
          <Text style={styles.demoTitle}>Your recent activity</Text>
          <Text style={styles.demoText} onPress={retry}>
            {error ? "Offline. Tap to retry" : !data ? "Loading..." : !data.length ?
              "No saved reports or requests. Tap to refresh." :
              "Latest " + data.length + " entries in your account. Tap to refresh."}
          </Text>
        </View>
        {data?.map(item => (
          <View key={item.id} style={[styles.demoNotice, {marginTop: 12}]}>
            <Text style={styles.demoTitle}>{item.kind} / {item.title}</Text>
            <Text style={styles.demoText}>{new Date(item.created).toLocaleString()}</Text>
            {!!item.description && <Text style={styles.demoText}>{item.description}</Text>}
            <Text style={styles.demoText}>
              {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)} / {item.files} attachments
            </Text>
          </View>
        ))}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            ROADNEXUS · CONNECTED ROAD SAFETY
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 35,
  },

  section: {
    marginTop: 28,
  },

  demoNotice: {
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 13,
    marginTop: 25,
  },

  demoTitle: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "800",
  },

  demoText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 5,
  },

  footer: {
    alignItems: "center",
    marginTop: 28,
  },

  footerText: {
    color: COLORS.textSecondary,
    fontSize: 9,
    letterSpacing: 1.5,
    fontWeight: "700",
  },
});
