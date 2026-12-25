import { themedStyles, useColors } from "@/services/appTheme";
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";


interface Props {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export default function SubmitReportButton({
  onPress,
  loading = false,
  disabled = false,
}: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.text} />
      ) : (
        <>
          <Ionicons
            name="send"
            size={17}
            color={COLORS.text}
          />

          <Text style={styles.text}>
            Submit Incident Report
          </Text>

          <Ionicons
            name="arrow-forward"
            size={17}
            color={COLORS.text}
          />
        </>
      )}
    </Pressable>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  button: {
    height: 54,
    backgroundColor: COLORS.primary,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
    marginTop: 24,
    elevation: 4,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
}));
