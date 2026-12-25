import { themedStyles, useColors } from "@/services/appTheme";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";


export default function ReportHeader() {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => router.back()}
        style={styles.backButton}
        hitSlop={10}
      >
        <Ionicons
          name="arrow-back"
          size={21}
          color={COLORS.text}
        />
      </Pressable>

      <View style={styles.heading}>
        <Text style={styles.title}>Report Incident</Text>
        <Text style={styles.subtitle}>
          Help make roads safer for everyone.
        </Text>
      </View>

      <View style={styles.iconContainer}>
        <Ionicons
          name="shield-checkmark-outline"
          size={25}
          color={COLORS.cyan}
        />
      </View>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 13,
  },
  heading: {
    flex: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 5,
  },
  iconContainer: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
}));
