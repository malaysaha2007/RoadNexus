
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../../constants/colors";

interface Props {
  title: string;
  subtitle?: string;
}

export default function SectionHeader({
  title,
  subtitle,
}: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.indicator} />

      <View>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? (
          <Text style={styles.subtitle}>{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 7,
    marginBottom: 14,
  },
  indicator: {
    width: 3,
    height: 19,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
  },
  title: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 3,
  },
});
