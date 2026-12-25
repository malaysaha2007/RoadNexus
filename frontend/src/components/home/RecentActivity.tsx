import { themedStyles, useColors } from "@/services/appTheme";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";


export type ActivityEntry = {
  id: number;
  kind: string;
  title: string;
  created: string;
  description: string;
  files: number;
  latitude: number | null;
  longitude: number | null;
};

interface Props {
  items?: ActivityEntry[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

function getActivityIcon(
  kind: string
): keyof typeof Ionicons.glyphMap {
  const value = kind.toLowerCase();

  if (value.includes("report")) {
    return "alert-circle-outline";
  }

  if (value.includes("help")) {
    return "hand-left-outline";
  }

  return "time-outline";
}

function formatActivityTime(value: string) {
  const timestamp = Date.parse(value);

  if (Number.isNaN(timestamp)) {
    return "Time unavailable";
  }

  const elapsed = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(elapsed / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);

  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function openDashboard() {
  router.push("/dashboard");
}

export default function RecentActivity({
  items,
  loading,
  error,
  onRetry,
}: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  const preview = items?.slice(0, 3) ?? [];

  return (
    <View style={styles.card}>
      {loading && preview.length === 0 ? (
        <View style={styles.state}>
          <ActivityIndicator color={COLORS.cyan} />
          <Text style={styles.stateText}>
            Loading recent activity...
          </Text>
        </View>
      ) : error && preview.length === 0 ? (
        <View style={styles.state}>
          <Ionicons
            name="cloud-offline-outline"
            size={26}
            color={COLORS.orange}
          />
          <Text style={styles.stateTitle}>
            Couldn&apos;t load activity
          </Text>
          <Text style={styles.stateText}>
            Check your connection and try again.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : preview.length === 0 ? (
        <View style={styles.state}>
          <Ionicons
            name="time-outline"
            size={28}
            color={COLORS.textSecondary}
          />
          <Text style={styles.stateTitle}>
            No recent activity yet
          </Text>
          <Text style={styles.stateText}>
            Your submitted reports and help requests will
            appear here.
          </Text>
        </View>
      ) : (
        <>
          {preview.map((item, index) => (
            <View key={item.id}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.kind}: ${item.title}. Open activity dashboard.`}
                onPress={openDashboard}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.iconWrap}>
                  <Ionicons
                    name={getActivityIcon(item.kind)}
                    size={20}
                    color={COLORS.cyan}
                  />
                </View>

                <View style={styles.details}>
                  <Text
                    style={styles.title}
                    numberOfLines={1}
                  >
                    {item.title || "Untitled activity"}
                  </Text>

                  <Text style={styles.meta} numberOfLines={1}>
                    {item.kind} Â· {formatActivityTime(item.created)}
                    {item.files > 0
                      ? ` Â· ${item.files} file${item.files > 1 ? "s" : ""}`
                      : ""}
                  </Text>

                  {!!item.description?.trim() && (
                    <Text
                      style={styles.description}
                      numberOfLines={1}
                    >
                      {item.description.trim()}
                    </Text>
                  )}
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </Pressable>

              {index < preview.length - 1 && (
                <View style={styles.divider} />
              )}
            </View>
          ))}

          {error && (
            <View style={styles.inlineError}>
              <Text style={styles.inlineErrorText}>
                Couldn&apos;t refresh. Showing previous activity.
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          )}
        </>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={openDashboard}
        style={({ pressed }) => [
          styles.footer,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.footerText}>
          View all activity
        </Text>

        <Ionicons
          name="arrow-forward"
          size={15}
          color={COLORS.cyan}
        />
      </Pressable>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 26,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 13,
  },

  pressed: {
    opacity: 0.7,
  },

  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.tint,
    justifyContent: "center",
    alignItems: "center",
  },

  details: {
    flex: 1,
  },

  title: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  meta: {
    color: COLORS.cyan,
    fontSize: 10,
    marginTop: 4,
  },

  description: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  state: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    gap: 9,
  },

  stateTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  stateText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
  },

  retryButton: {
    marginTop: 5,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
  },

  retryText: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "800",
  },

  inlineError: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },

  inlineErrorText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    flex: 1,
  },

  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  footerText: {
    color: COLORS.cyan,
    fontSize: 11,
    fontWeight: "800",
  },
}));
