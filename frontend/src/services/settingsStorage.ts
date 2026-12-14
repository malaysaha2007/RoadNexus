import AsyncStorage from "@react-native-async-storage/async-storage";

const SETTINGS_STORAGE_KEY = "@roadnexus/settings/v1";
const DEMO_REPORTS_STORAGE_KEY = "@roadnexus/demo-reports/v1";
const DEMO_HELP_REQUESTS_STORAGE_KEY = "@roadnexus/demo-help-requests/v1";

export interface RoadNexusSettings {
  vehicleName: string;
  registrationNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  notifications: {
    hazardUpdates: boolean;
    activityUpdates: boolean;
    emergencyUpdates: boolean;
  };
}

export const DEFAULT_ROADNEXUS_SETTINGS: RoadNexusSettings = {
  vehicleName: "My Vehicle",
  registrationNumber: "MP 20 XX 1234",
  emergencyContactName: "",
  emergencyContactPhone: "",
  notifications: {
    hazardUpdates: true,
    activityUpdates: true,
    emergencyUpdates: true,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Read locally saved profile and preference values, falling back field-by-field. */
export async function loadRoadNexusSettings(): Promise<RoadNexusSettings> {
  const storedValue = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!storedValue) {
    return DEFAULT_ROADNEXUS_SETTINGS;
  }

  try {
    const parsed: unknown = JSON.parse(storedValue);
    if (!isRecord(parsed)) {
      return DEFAULT_ROADNEXUS_SETTINGS;
    }

    const storedNotifications = isRecord(parsed.notifications)
      ? parsed.notifications
      : {};

    return {
      vehicleName:
        typeof parsed.vehicleName === "string"
          ? parsed.vehicleName
          : DEFAULT_ROADNEXUS_SETTINGS.vehicleName,
      registrationNumber:
        typeof parsed.registrationNumber === "string"
          ? parsed.registrationNumber
          : DEFAULT_ROADNEXUS_SETTINGS.registrationNumber,
      emergencyContactName:
        typeof parsed.emergencyContactName === "string"
          ? parsed.emergencyContactName
          : DEFAULT_ROADNEXUS_SETTINGS.emergencyContactName,
      emergencyContactPhone:
        typeof parsed.emergencyContactPhone === "string"
          ? parsed.emergencyContactPhone
          : DEFAULT_ROADNEXUS_SETTINGS.emergencyContactPhone,
      notifications: {
        hazardUpdates:
          typeof storedNotifications.hazardUpdates === "boolean"
            ? storedNotifications.hazardUpdates
            : DEFAULT_ROADNEXUS_SETTINGS.notifications.hazardUpdates,
        activityUpdates:
          typeof storedNotifications.activityUpdates === "boolean"
            ? storedNotifications.activityUpdates
            : DEFAULT_ROADNEXUS_SETTINGS.notifications.activityUpdates,
        emergencyUpdates:
          typeof storedNotifications.emergencyUpdates === "boolean"
            ? storedNotifications.emergencyUpdates
            : DEFAULT_ROADNEXUS_SETTINGS.notifications.emergencyUpdates,
      },
    };
  } catch {
    return DEFAULT_ROADNEXUS_SETTINGS;
  }
}

/** Persist profile and preference values on this device only. */
export async function saveRoadNexusSettings(
  settings: RoadNexusSettings,
): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

/**
 * Clear only the prototype's saved activity records.
 * Vehicle profile, emergency contact and notification preferences are retained.
 */
export async function clearRoadNexusDemoActivity(): Promise<void> {
  await AsyncStorage.multiRemove([
    DEMO_REPORTS_STORAGE_KEY,
    DEMO_HELP_REQUESTS_STORAGE_KEY,
  ]);
}
