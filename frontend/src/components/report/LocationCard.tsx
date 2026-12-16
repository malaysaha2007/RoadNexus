import { useState } from "react";

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";

import { COLORS } from "../../constants/colors";
import { ReportLocation } from "../../types/report";

interface Props {
  location: ReportLocation | null;
  onLocationChange: (location: ReportLocation) => void;
}

export default function LocationCard({
  location,
  onLocationChange,
}: Props) {
  const [loading, setLoading] = useState(false);

  const detectLocation = async () => {
    try {
      setLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow location access to detect your current position."
        );
        return;
      }

      const currentLocation =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

      onLocationChange({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
    } catch {
      Alert.alert(
        "Location Error",
        "Unable to detect your location. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.iconBox}>
          <Ionicons
            name="location"
            size={22}
            color={COLORS.cyan}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.title}>
            Current Location
          </Text>

          <Text style={styles.subtitle}>
            {location
              ? "GPS coordinates captured"
              : "Location not detected yet"}
          </Text>
        </View>

        <View
          style={[
            styles.status,
            location && styles.activeStatus,
          ]}
        >
          <View
            style={[
              styles.dot,
              location && styles.activeDot,
            ]}
          />
          <Text
            style={[
              styles.statusText,
              location && styles.activeText,
            ]}
          >
            {location ? "Located" : "Pending"}
          </Text>
        </View>
      </View>

      {location && (
        <View style={styles.coordinates}>
          <Text style={styles.coordinateText}>
            Latitude: {location.latitude.toFixed(6)}
          </Text>
          <Text style={styles.coordinateText}>
            Longitude: {location.longitude.toFixed(6)}
          </Text>
        </View>
      )}

      <Pressable
        style={styles.button}
        onPress={detectLocation}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <>
            <Ionicons
              name="navigate-outline"
              size={17}
              color={COLORS.white}
            />
            <Text style={styles.buttonText}>
              {location ? "Refresh Location" : "Detect My Location"}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    marginLeft: 11,
  },
  title: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 13,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surfaceLight,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeStatus: {
    backgroundColor: "#123B32",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: COLORS.orange,
  },
  activeDot: {
    backgroundColor: COLORS.green,
  },
  statusText: {
    fontSize: 9,
    color: COLORS.orange,
    fontWeight: "600",
  },
  activeText: {
    color: COLORS.green,
  },
  coordinates: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 13,
    gap: 5,
  },
  coordinateText: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  button: {
    marginTop: 14,
    height: 43,
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
});
