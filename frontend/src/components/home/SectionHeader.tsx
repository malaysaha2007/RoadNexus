import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../constants/colors";

interface Props {
  title: string;
  subtitle?: string;
}

export default function SectionHeader({ title, subtitle }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.indicator} />
      <View style={styles.textBlock}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: 1,
    marginBottom: 14,
  },
  indicator: {
    width: 4,
    height: 30,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.05,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 3,
  },
});
