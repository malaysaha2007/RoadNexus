import { themedStyles, useColors } from "@/services/appTheme";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
} from "react-native";


interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function DescriptionInput({
  value,
  onChange,
}: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Describe the incident, its severity, and any important details..."
        placeholderTextColor={COLORS.textSecondary}
        multiline
        textAlignVertical="top"
        maxLength={500}
        value={value}
        onChangeText={onChange}
      />

      <Text style={styles.counter}>
        {value.length}/500 characters
      </Text>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
  },
  input: {
    minHeight: 115,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 21,
  },
  counter: {
    color: COLORS.textSecondary,
    fontSize: 10,
    textAlign: "right",
    marginTop: 8,
  },
}));
