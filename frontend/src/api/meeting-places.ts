import { normalizePlaceUrl, type PlaceDraft } from "./saved-places";
import { BACKEND_URL } from "@/config/api";

const BASE_URL = `${BACKEND_URL}/api/meetings`;
export type MeetingPlace = PlaceDraft & {
  memo: string;
  meetingPlaceId: string;
  meetingId: string;
  userId: string;
  placeId: string | null;
  latitude: number | null;
  longitude: number | null;
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function id(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    return String(value);
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return value;
  throw new Error("장소 또는 모임 ID를 확인해 주세요.");
}

function text(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  throw new Error("장소 정보의 응답 형식이 올바르지 않아요.");
}

function coordinate(value: unknown, limit: number): number | null {
  if (value == null) return null;
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n) || Math.abs(n) > limit)
    throw new Error("좌표 응답 형식이 올바르지 않아요.");
  return n;
}

function parse(value: unknown, meetingId: string): MeetingPlace {
  if (!record(value)) throw new Error("모임 장소 응답 형식을 확인해 주세요.");
  if (id(value.meetingId) !== id(meetingId))
    throw new Error("응답의 모임 ID가 요청과 달라요.");
  return {
    meetingPlaceId: id(value.meetingPlaceId),
    meetingId: id(value.meetingId),
    userId: id(value.userId),
    placeId: value.placeId == null ? null : id(value.placeId),
    sourceUrl: text(value.url),
    name: text(value.name),
    region: text(value.regionName),
    category: text(value.category).trim() || "미분류",
    memo: text(value.memo),
    latitude: coordinate(value.latitude, 90),
    longitude: coordinate(value.longitude, 180),
  };
}

function parseList(value: unknown, meetingId: string): MeetingPlace[] {
  if (!Array.isArray(value))
    throw new Error("모임 장소 목록 응답 형식을 확인해 주세요.");
  const result = value.map((item) => parse(item, meetingId));
  if (new Set(result.map((p) => p.meetingPlaceId)).size !== result.length)
    throw new Error("응답에 중복 장소 ID가 있어요.");
  return result;
}

function payload(draft: PlaceDraft) {
  const url = normalizePlaceUrl(draft.sourceUrl);
  const name = draft.name.trim();
  const regionName = draft.region.trim();
  const category = draft.category.trim() || "미분류";
  if (!url && !name && !regionName)
    throw new Error("URL, 장소 이름, 지역 중 하나 이상 입력해 주세요.");
  if (name.length > 80)
    throw new Error("장소 이름은 80자 이하로 입력해 주세요.");
  if (regionName.length > 120)
    throw new Error("지역은 120자 이하로 입력해 주세요.");
  if (category.length > 255) throw new Error("카테고리가 너무 길어요.");
  if (
    draft.memo !== undefined &&
    (typeof draft.memo !== "string" || draft.memo.length > 255)
  ) {
    throw new Error("메모는 255자 이하로 입력해 주세요.");
  }
  const coordinates: { latitude?: number; longitude?: number } = {};
  if (draft.latitude != null || draft.longitude != null) {
    if (
      typeof draft.latitude !== "number" ||
      typeof draft.longitude !== "number" ||
      !Number.isFinite(draft.latitude) ||
      !Number.isFinite(draft.longitude) ||
      Math.abs(draft.latitude) > 90 ||
      Math.abs(draft.longitude) > 180 ||
      !regionName
    ) {
      throw new Error("지도에서 장소를 다시 선택해 주세요.");
    }
    coordinates.latitude = draft.latitude;
    coordinates.longitude = draft.longitude;
  }
  return {
    ...coordinates,
    ...(draft.memo === undefined ? {} : { memo: draft.memo }),
    inputType: url ? "URL" : name ? "PLACE" : "REGION",
    url,
    name,
    regionName,
    category,
  };
}

async function request(
  meetingId: string,
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = `${BASE_URL}/${id(meetingId)}/places${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      method === "GET"
        ? "서버와 연결하지 못했어요."
        : "응답을 받지 못했어요. 처리됐을 수도 있으니 목록을 다시 조회해 확인해 주세요.",
    );
  }
  if (!response.ok) {
    if (response.status === 401)
      throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
    if (response.status === 403)
      throw new Error("모임 참여 여부 또는 수정·삭제 권한을 확인해 주세요.");
    if (response.status === 404)
      throw new Error("모임이나 장소를 찾을 수 없어요.");
    const raw = await response.text().catch(() => "");
    let message = "";
    try {
      const data: unknown = JSON.parse(raw);
      if (record(data) && typeof data.message === "string")
        message = data.message;
    } catch {
      if (!raw.includes("<")) message = raw.trim();
    }
    throw new Error(
      message && message.length <= 250
        ? message
        : `모임 장소 요청에 실패했어요. (${response.status})`,
    );
  }
  if (method === "DELETE") return null;
  try {
    return await response.json();
  } catch {
    throw new Error(
      method === "GET"
        ? "서버 응답을 읽지 못했어요."
        : "처리 응답을 읽지 못했어요. 목록을 다시 조회해 결과를 확인해 주세요.",
    );
  }
}

export async function getMeetingPlacesApi(
  meetingId: string,
  signal?: AbortSignal,
): Promise<MeetingPlace[]> {
  return parseList(
    await request(meetingId, "", "GET", undefined, signal),
    meetingId,
  );
}

export async function getMeetingPlaceApi(
  meetingId: string,
  placeId: string,
  signal?: AbortSignal,
): Promise<MeetingPlace> {
  const result = parse(
    await request(meetingId, `/${id(placeId)}`, "GET", undefined, signal),
    meetingId,
  );
  if (result.meetingPlaceId !== id(placeId))
    throw new Error("요청한 장소와 응답 ID가 달라요.");
  return result;
}

export async function createMeetingPlaceApi(
  meetingId: string,
  draft: PlaceDraft,
): Promise<MeetingPlace> {
  const data = await request(meetingId, "", "POST", {
    latitude: null,
    longitude: null,
    ...payload(draft),
  });
  try {
    return parse(data, meetingId);
  } catch {
    throw new Error(
      "저장 응답을 확인하지 못했어요. 다시 등록하기 전에 목록을 조회해 주세요.",
    );
  }
}

export async function updateMeetingPlaceApi(
  meetingId: string,
  placeId: string,
  draft: PlaceDraft,
): Promise<MeetingPlace> {
  // 빈 문자열은 기존 입력값을 지웁니다. 생략한 좌표는 서버에서 유지됩니다.
  const data = await request(
    meetingId,
    `/${id(placeId)}`,
    "PATCH",
    payload(draft),
  );
  try {
    const result = parse(data, meetingId);
    if (result.meetingPlaceId !== id(placeId)) throw new Error("ID mismatch");
    return result;
  } catch {
    throw new Error(
      "수정 응답을 확인하지 못했어요. 목록을 다시 조회해 주세요.",
    );
  }
}

export async function deleteMeetingPlaceApi(
  meetingId: string,
  placeId: string,
): Promise<void> {
  await request(meetingId, `/${id(placeId)}`, "DELETE");
}

export async function shareSavedPlacesApi(
  meetingId: string,
  placeIds: string[],
): Promise<MeetingPlace[]> {
  const uniqueIds = [...new Set(placeIds)];
  if (!uniqueIds.length) throw new Error("공유할 관심 장소를 선택해 주세요.");
  const numericIds = uniqueIds.map((value) => {
    const n = Number(id(value));
    if (!Number.isSafeInteger(n))
      throw new Error("장소 ID가 안전하게 처리할 수 있는 범위를 벗어났어요.");
    return n;
  });
  const data = await request(meetingId, "/share", "POST", {
    placeIds: numericIds,
  });
  try {
    return parseList(data, meetingId);
  } catch {
    throw new Error(
      "공유 응답을 확인하지 못했어요. 다시 공유하기 전에 목록을 조회해 주세요.",
    );
  }
}