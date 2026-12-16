import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "../../constants/colors";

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
        <ActivityIndicator color={COLORS.white} />
      ) : (
        <>
          <Ionicons
            name="send"
            size={17}
            color={COLORS.white}
          />

          <Text style={styles.text}>
            Submit Incident Report
          </Text>

          <Ionicons
            name="arrow-forward"
            size={17}
            color={COLORS.white}
          />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
