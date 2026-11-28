import { BACKEND_URL } from "@/config/api";

export const PLACE_CATEGORIES = [
  "음식점",
  "카페",
  "놀거리",
  "쇼핑",
  "기타",
  "미분류",
] as const;

export const MEMO_MAX_LENGTH = 255;

export type InputType = "URL" | "PLACE" | "REGION";

export type PlaceDraft = {
  sourceUrl: string;
  name: string;
  region: string;
  category: string;
  memo?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type SavedPlace = PlaceDraft & {
  id: string;
  memo: string;
  inputType: InputType;
  latitude: number | null;
  longitude: number | null;
};

export function emptyPlaceDraft(): PlaceDraft {
  return { sourceUrl: "", name: "", region: "", category: "미분류", memo: "" };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseId(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return value;
  throw new Error("장소 ID의 응답 형식이 올바르지 않아요.");
}

function parseText(value: unknown): string {
  if (value === null) return "";
  if (typeof value === "string") return value;
  throw new Error("장소 정보의 응답 형식을 확인해 주세요.");
}

function parseCoordinate(value: unknown, limit: number): number | null {
  if (value === null) return null;
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  if (!Number.isFinite(number) || Math.abs(number) > limit) {
    throw new Error("장소 좌표의 응답 형식이 올바르지 않아요.");
  }
  return number;
}

function parsePlace(value: unknown): SavedPlace {
  if (!isRecord(value)) throw new Error("장소 응답 형식을 확인해 주세요.");
  const { inputType } = value;
  if (inputType !== "URL" && inputType !== "PLACE" && inputType !== "REGION") {
    throw new Error("장소 입력 유형의 응답 형식을 확인해 주세요.");
  }
  return {
    id: parseId(value.id),
    inputType,
    sourceUrl: parseText(value.url),
    name: parseText(value.name),
    region: parseText(value.regionName),
    category: parseText(value.category).trim() || "미분류",
    memo: value.memo == null ? "" : parseText(value.memo),
    latitude: parseCoordinate(value.latitude, 90),
    longitude: parseCoordinate(value.longitude, 180),
  };
}

export function normalizePlaceUrl(input: string): string {
  const value = input.trim();
  if (!value) return "";
  if (/\s/.test(value)) throw new Error("URL에는 공백을 넣을 수 없어요.");
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) {
    throw new Error("http 또는 https 웹 링크를 입력해 주세요.");
  }
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    throw new Error("올바른 URL을 입력해 주세요.");
  }
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !parsed.hostname.includes(".") ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error("올바른 웹사이트 URL을 입력해 주세요.");
  }
  // 현재 엔티티의 String 컬럼 기본 길이에 맞춘 제한입니다.
  if (parsed.toString().length > 255) {
    throw new Error(
      "현재는 URL을 255자까지 저장할 수 있어요. 짧은 공유 링크를 사용해 주세요.",
    );
  }
  return parsed.toString();
}

function makePayload(draft: PlaceDraft) {
  const url = normalizePlaceUrl(draft.sourceUrl);
  const name = draft.name.trim();
  const regionName = draft.region.trim();
  const category = draft.category.trim() || "미분류";
  if (!url && !name && !regionName) {
    throw new Error("원문 URL, 장소 이름, 지역 중 하나 이상 입력해 주세요.");
  }
  if (name.length > 80)
    throw new Error("장소 이름은 80자 이하로 입력해 주세요.");
  if (regionName.length > 120)
    throw new Error("지역은 120자 이하로 입력해 주세요.");
  if (category.length > 255) throw new Error("카테고리가 너무 길어요.");

  const memo = draft.memo;
  if (
    memo !== undefined &&
    (typeof memo !== "string" || memo.length > MEMO_MAX_LENGTH)
  ) {
    throw new Error(`메모는 ${MEMO_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }

  const inputType: InputType = url ? "URL" : name ? "PLACE" : "REGION";
  // updatePlace()는 null을 무시하므로, 필드를 지울 때는 빈 문자열을 보냅니다.
  return {
    inputType,
    url,
    name,
    regionName,
    category,
    ...(memo === undefined ? {} : { memo }),
    ...coordinatePayload(draft),
  };
}

function coordinatePayload(draft: PlaceDraft): {
  latitude?: number;
  longitude?: number;
} {
  const { latitude, longitude } = draft;
  if (latitude == null && longitude == null) return {};
  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  ) {
    throw new Error("지도에서 올바른 위치를 선택해 주세요.");
  }
  if (!draft.region.trim())
    throw new Error("선택한 위치 정보를 확인해 주세요.");
  return { latitude, longitude };
}

async function request(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api/places${path}`, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      method === "GET"
        ? "서버에 연결하지 못했어요. 백엔드 실행 상태를 확인해 주세요."
        : "서버 응답을 받지 못했어요. 처리됐을 수도 있으니 목록을 다시 조회해 확인해 주세요.",
    );
  }

  if (!response.ok) {
    if (response.status === 401)
      throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
    if (response.status === 403)
      throw new Error("이 장소에 접근할 권한이 없어요.");
    if (response.status === 404)
      throw new Error("장소 또는 API 주소를 찾을 수 없어요.");
    const raw = await response.text().catch(() => "");
    let message = "";
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed) && typeof parsed.message === "string")
        message = parsed.message;
    } catch {
      if (!raw.includes("<") && raw.length <= 250) message = raw.trim();
    }
    throw new Error(
      message && message.length <= 250
        ? message
        : `장소 요청에 실패했어요. (${response.status})`,
    );
  }

  if (method === "DELETE") return null;
  try {
    return await response.json();
  } catch {
    throw new Error(
      method === "GET"
        ? "서버의 JSON 응답을 읽지 못했어요."
        : "처리 응답을 읽지 못했어요. 목록을 다시 조회해 저장 여부를 확인해 주세요.",
    );
  }
}

export async function getSavedPlacesApi(
  signal?: AbortSignal,
): Promise<SavedPlace[]> {
  const data = await request("", "GET", undefined, signal);
  if (!Array.isArray(data))
    throw new Error("장소 목록의 응답 형식이 올바르지 않아요.");
  const places = data.map(parsePlace);
  if (new Set(places.map((place) => place.id)).size !== places.length) {
    throw new Error("장소 목록에 중복 ID가 있어요.");
  }
  return places;
}

export async function getSavedPlaceApi(
  id: string,
  signal?: AbortSignal,
): Promise<SavedPlace> {
  const validId = parseId(id);
  const place = parsePlace(
    await request(`/${validId}`, "GET", undefined, signal),
  );
  if (place.id !== validId)
    throw new Error("요청한 장소와 응답의 ID가 달라요.");
  return place;
}

export async function createSavedPlaceApi(
  draft: PlaceDraft,
): Promise<SavedPlace> {
  const data = await request("", "POST", {
    latitude: null,
    longitude: null,
    ...makePayload(draft),
  });
  try {
    return parsePlace(data);
  } catch {
    throw new Error(
      "저장 응답 형식을 확인하지 못했어요. 다시 저장하기 전에 목록을 조회해 주세요.",
    );
  }
}

export async function updateSavedPlaceApi(
  id: string,
  draft: PlaceDraft,
): Promise<SavedPlace> {
  const validId = parseId(id);
  // 선택한 좌표를 전송하고, 좌표가 없는 기존 호출은 서버 값을 유지합니다.
  const data = await request(`/${validId}`, "PATCH", makePayload(draft));
  try {
    const place = parsePlace(data);
    if (place.id !== validId) throw new Error("ID mismatch");
    return place;
  } catch {
    throw new Error(
      "수정 응답을 확인하지 못했어요. 목록을 다시 조회해 수정 결과를 확인해 주세요.",
    );
  }
}

export async function deleteSavedPlaceApi(id: string): Promise<void> {
  await request(`/${parseId(id)}`, "DELETE");
}

export function getPlaceTitle(place: PlaceDraft): string {
  if (place.name.trim()) return place.name.trim();
  if (place.region.trim()) return place.region.trim();
  try {
    return `${new URL(place.sourceUrl).hostname.replace(/^www\./, "")} 저장한 링크`;
  } catch {
    return "저장한 링크";
  }
}