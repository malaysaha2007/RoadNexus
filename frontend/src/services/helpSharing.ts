export type HelpShareOptions = {
  includePreciseLocation: boolean;
  includeLandmark: boolean;
  includeDescription: boolean;
  includeVehicleDetails: boolean;
  includeRegistration: boolean;
};

export type HelpShareProfile = {
  vehicleType?: string;
  vehicleName?: string;
  vehicleColor?: string;
  vehicleNumber?: string;
} | null | undefined;

export type HelpSharePayload = {
  sosMessage?: string;
  referenceId?: number;
  category: string;
  description?: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  capturedAt?: string | null;
  accuracyMeters?: number | null;
  savedAt?: string | null;
  profile?: HelpShareProfile;
  options: HelpShareOptions;
};

export function mapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}

function validDateLabel(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

function parsedDetails(value?: string) {
  const lines = (value ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const landmarkLine = lines.find(line => /^landmark\s*·/i.test(line));
  const situationLine = lines.find(line => /^situation details\s*·/i.test(line));
  return {
    narrative: lines.filter(line => !/^\s*(landmark|situation details)\s*·/i.test(line)).join("\n").trim(),
    landmark: landmarkLine?.replace(/^landmark\s*·\s*/i, "").trim() ?? "",
    situationDetails: situationLine?.replace(/^situation details\s*·\s*/i, "").trim() ?? "",
  };
}

export function buildHelpShareMessage(payload: HelpSharePayload) {
  const { options, profile } = payload;
  const details = parsedDetails(payload.description);
  const landmark = payload.landmark?.trim() || details.landmark;
  const hasCoordinates = Number.isFinite(payload.latitude) && Number.isFinite(payload.longitude);
  const latitude = payload.latitude as number;
  const longitude = payload.longitude as number;
  const lines = [
    payload.sosMessage?.trim() || "I need assistance. Please contact me.",
    "",
    `RoadNexus assistance${payload.referenceId ? ` · Reference #${payload.referenceId}` : ""}`,
    `Category: ${payload.category}`,
  ];

  if (options.includeDescription) {
    if (details.narrative) lines.push(`Situation: ${details.narrative}`);
    if (details.situationDetails) lines.push(`Situation details: ${details.situationDetails}`);
  }

  if (options.includeLandmark && landmark) {
    lines.push(`Landmark / road: ${landmark}`);
  }

  if (options.includePreciseLocation) {
    if (hasCoordinates) {
      lines.push(`GPS coordinates: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
      lines.push(`Open map: ${mapsUrl(latitude, longitude)}`);
      const captured = validDateLabel(payload.capturedAt);
      if (captured) lines.push(`GPS captured at: ${captured}`);
      if (typeof payload.accuracyMeters === "number" && Number.isFinite(payload.accuracyMeters) && payload.accuracyMeters >= 0) {
        lines.push(`Estimated GPS accuracy: ±${Math.round(payload.accuracyMeters)} m`);
      }
    } else {
      lines.push("Exact GPS coordinates were not available when this message was prepared.");
    }
  }

  if (options.includeVehicleDetails) {
    const vehicle = [profile?.vehicleType, profile?.vehicleName, profile?.vehicleColor]
      .map(value => value?.trim()).filter(Boolean);
    if (vehicle.length) lines.push(`Vehicle details: ${vehicle.join(" · ")}`);
  }

  if (options.includeRegistration && profile?.vehicleNumber?.trim()) {
    lines.push(`Vehicle registration: ${profile.vehicleNumber.trim()}`);
  }

  if (!options.includePreciseLocation && !options.includeLandmark) {
    lines.push("Location details were omitted by the user's sharing preferences.");
  } else if (!options.includePreciseLocation && options.includeLandmark && !landmark) {
    lines.push("No landmark was provided, and exact GPS coordinates were excluded by the user's sharing preferences.");
  }

  const savedAt = validDateLabel(payload.savedAt);
  if (savedAt) lines.push(`Request recorded at: ${savedAt}`);

  lines.push(
    "",
    "This message was prepared and shared manually by the user. RoadNexus has not notified responders or dispatched assistance.",
    "For immediate danger in India, call 112.",
  );

  return lines.filter(Boolean).join("\n");
}
