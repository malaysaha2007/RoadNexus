import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DemoHelpCategory, DemoHelpRequest } from "../types/demoHelpRequest";

const STORAGE_KEY = "@roadnexus/demo-help-requests/v1";
const MAX_SAVED_REQUESTS = 50;

const VALID_CATEGORIES: DemoHelpCategory[] = [
  "Roadside assistance",
  "Medical assistance",
  "Police / personal safety",
  "Fire / smoke",
  "Other assistance",
];

function isDemoHelpRequest(value: unknown): value is DemoHelpRequest {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const request = value as Record<string, unknown>;
  return (
    typeof request.id === "string" &&
    typeof request.category === "string" &&
    VALID_CATEGORIES.includes(request.category as DemoHelpCategory) &&
    typeof request.description === "string" &&
    typeof request.location === "string" &&
    typeof request.requestedAt === "string" &&
    !Number.isNaN(Date.parse(request.requestedAt))
  );
}

/** Read locally saved demo requests, newest first. */
export async function getDemoHelpRequests(): Promise<DemoHelpRequest[]> {
  const storedValue = await AsyncStorage.getItem(STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  const parsed: unknown = JSON.parse(storedValue);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter(isDemoHelpRequest)
    .sort(
      (first, second) =>
        Date.parse(second.requestedAt) - Date.parse(first.requestedAt),
    );
}

/** Save a demo request on this device; retain at most 50 recent requests. */
export async function saveDemoHelpRequest(
  request: DemoHelpRequest,
): Promise<DemoHelpRequest[]> {
  const existingRequests = await getDemoHelpRequests();
  const updatedRequests = [
    request,
    ...existingRequests.filter((item) => item.id !== request.id),
  ]
    .sort(
      (first, second) =>
        Date.parse(second.requestedAt) - Date.parse(first.requestedAt),
    )
    .slice(0, MAX_SAVED_REQUESTS);

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedRequests));
  return updatedRequests;
}
