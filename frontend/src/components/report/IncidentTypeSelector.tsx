import { themedStyles, useColors } from "@/services/appTheme";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { INCIDENT_TYPES } from "../../constants/reportData";
import { IncidentType } from "../../types/report";

interface Props {
  selectedType: IncidentType | null;
  onSelect: (type: IncidentType) => void;
}

export default function IncidentTypeSelector({
  selectedType,
  onSelect,
}: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {INCIDENT_TYPES.map((item) => {
        const selected = selectedType === item.title;

        return (
          <Pressable
            key={item.title}
            onPress={() => onSelect(item.title)}
            style={[
              styles.card,
              selected && styles.selectedCard,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                selected && styles.selectedIconBox,
              ]}
            >
              <Ionicons
                name={item.icon as any}
                size={23}
                color={
                  selected ? COLORS.text : COLORS.cyan
                }
              />
            </View>

            <Text style={styles.title}>
              {item.title}
            </Text>

            <Text style={styles.description}>
              {item.description}
            </Text>

            {selected && (
              <View style={styles.check}>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={COLORS.cyan}
                />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47%",
    minHeight: 133,
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    position: "relative",
  },
  selectedCard: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceLight,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  selectedIconBox: {
    backgroundColor: COLORS.primary,
  },
  title: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 5,
  },
  check: {
    position: "absolute",
    right: 10,
    top: 10,
  },
}));
