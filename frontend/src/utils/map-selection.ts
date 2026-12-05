export type MapSelection = {
  regionName: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type RegionMapPickerProps = {
  onSelect: (selection: MapSelection) => void;
};

export function readMapSelection(
  raw: unknown,
): MapSelection | null {
  if (typeof raw !== "string" || raw.length > 10000) {
    return null;
  }

  try {
    const message = JSON.parse(raw);

    if (
      !message ||
      message.type !== "gather-region-selected" ||
      !message.payload
    ) {
      return null;
    }

    const value = message.payload;

    if (
      typeof value.regionName !== "string" ||
      !value.regionName.trim() ||
      value.regionName.length > 255 ||
      typeof value.address !== "string" ||
      typeof value.latitude !== "number" ||
      typeof value.longitude !== "number" ||
      !Number.isFinite(value.latitude) ||
      !Number.isFinite(value.longitude) ||
      Math.abs(value.latitude) > 90 ||
      Math.abs(value.longitude) > 180
    ) {
      return null;
    }

    return {
      regionName: value.regionName.trim(),
      address: value.address,
      latitude: value.latitude,
      longitude: value.longitude,
    };
  } catch {
    return null;
  }
} 