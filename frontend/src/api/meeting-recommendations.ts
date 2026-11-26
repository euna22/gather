const BACKEND_URL = "http://localhost:8080";

export type DepartureInput = {
  departureName: string;
  latitude: number;
  longitude: number;
};

export type PreferenceInput = {
  timeWeight: number;
  transferWeight: number;
  costWeight: number;
};

export type RecommendedRegion = {
  regionName: string;
  latitude: number;
  longitude: number;
  rank: number | null;
  avgMinutes?: number;
  avgTransfers?: number;
  avgCost?: number;
};

export type RecommendationResult = {
  regions: RecommendedRegion[];
  warnings: string[];
};

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validateMeetingId(meetingId: string): string {
  if (!/^[1-9]\d*$/.test(meetingId)) {
    throw new Error("모임 ID를 확인해 주세요.");
  }

  return meetingId;
}

function parseNumber(value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    throw new Error(`${label} 응답 형식을 확인해 주세요.`);
  }

  return value;
}

function parseRegion(value: unknown): RecommendedRegion {
  if (
    !isRecord(value) ||
    typeof value.regionName !== "string" ||
    !value.regionName.trim()
  ) {
    throw new Error("추천 지역 응답 형식을 확인해 주세요.");
  }

  const latitude = parseNumber(value.lat, "위도");
  const longitude = parseNumber(value.lng, "경도");

  const rank =
    value.rank == null
      ? null
      : parseNumber(value.rank, "순위");

  if (
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new Error("추천 지역 좌표를 확인해 주세요.");
  }

  if (
    rank !== null &&
    (!Number.isInteger(rank) || rank < 1)
  ) {
    throw new Error("추천 순위를 확인해 주세요.");
  }

  return {
    regionName: value.regionName.trim(),
    latitude,
    longitude,
    rank,
    avgMinutes:
      value.avgMinutes == null
        ? undefined
        : parseNumber(value.avgMinutes, "평균 이동시간"),
    avgTransfers:
      value.avgTransfers == null
        ? undefined
        : parseNumber(value.avgTransfers, "평균 환승 횟수"),
    avgCost:
      value.avgCost == null
        ? undefined
        : parseNumber(value.avgCost, "평균 이동 비용"),
  };
}

async function request(
  meetingId: string,
  path: string,
  method: "GET" | "PUT" | "POST",
  signal: AbortSignal,
  body?: unknown,
): Promise<unknown> {
  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${validateMeetingId(meetingId)}${path}`,
    {
      method,
      credentials: "include",
      signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body) }),
    },
  );

  const raw = await response.text();
  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    // 일반 텍스트 오류 응답은 아래에서 처리합니다.
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
    }

    if (response.status === 403) {
      throw new Error("모임 참여 권한을 확인해 주세요.");
    }

    if (response.status === 404) {
      throw new Error("모임 또는 API 주소를 찾을 수 없어요.");
    }

    let message = "";

    if (isRecord(data)) {
      for (const key of ["detail", "message"]) {
        const value = data[key];

        if (typeof value === "string" && value.trim()) {
          message = value.trim();
          break;
        }
      }
    } else if (!raw.includes("<")) {
      message = raw.trim();
    }

    throw new Error(
      message && message.length <= 300
        ? message
        : `요청에 실패했어요. (${response.status})`,
    );
  }

  return data;
}

export async function saveDepartureApi(
  meetingId: string,
  input: DepartureInput,
  signal: AbortSignal,
): Promise<void> {
  const departureName = input.departureName.trim();

  if (
    !departureName ||
    !Number.isFinite(input.latitude) ||
    Math.abs(input.latitude) > 90 ||
    !Number.isFinite(input.longitude) ||
    Math.abs(input.longitude) > 180
  ) {
    throw new Error("지도에서 출발지를 선택해 주세요.");
  }

  await request(meetingId, "/departure", "PUT", signal, {
    departureName,
    latitude: input.latitude,
    longitude: input.longitude,
  });
}

export async function savePreferencesApi(
  meetingId: string,
  input: PreferenceInput,
  signal: AbortSignal,
): Promise<void> {
  const values = [
    input.timeWeight,
    input.transferWeight,
    input.costWeight,
  ];

  if (
    values.some(
      (value) => !Number.isFinite(value) || value < 0,
    ) ||
    values.every((value) => value === 0)
  ) {
    throw new Error("이동 선호도를 확인해 주세요.");
  }

  await request(
    meetingId,
    "/preferences",
    "PUT",
    signal,
    input,
  );
}

export async function getSavedRecommendationsApi(
  meetingId: string,
  signal: AbortSignal,
): Promise<RecommendedRegion[]> {
  const data = await request(
    meetingId,
    "/recommendations",
    "GET",
    signal,
  );

  if (!Array.isArray(data)) {
    throw new Error("추천 목록 응답 형식을 확인해 주세요.");
  }

  const regions: RecommendedRegion[] = [];

  for (const item of data) {
    if (
      !isRecord(item) ||
      typeof item.recommended !== "boolean"
    ) {
      throw new Error("후보 지역 응답 형식을 확인해 주세요.");
    }

    if (item.recommended) {
      regions.push(parseRegion(item));
    }
  }

  return regions;
}

export async function recommendMeetingApi(
  meetingId: string,
  signal: AbortSignal,
): Promise<RecommendationResult> {
  const vote = await request(
    meetingId,
    "/votes",
    "GET",
    signal,
  );

  if (
    !isRecord(vote) ||
    typeof vote.voteStatus !== "string"
  ) {
    throw new Error("투표 상태를 확인하지 못했어요.");
  }

  if (vote.voteStatus !== "NOT_STARTED") {
    throw new Error(
      "투표가 시작되었거나 종료된 모임은 다시 추천할 수 없어요.",
    );
  }

  const data = await request(
    meetingId,
    "/recommendations",
    "POST",
    signal,
    {
      fairness: 0.3,
      maxCandidates: 4,
    },
  );

  if (
    !isRecord(data) ||
    String(data.meetingId) !== meetingId ||
    !Array.isArray(data.ranking) ||
    !Array.isArray(data.warnings)
  ) {
    throw new Error("추천 결과 응답 형식을 확인해 주세요.");
  }

  const warnings: string[] = [];

  for (const warning of data.warnings) {
    if (typeof warning !== "string") {
      throw new Error("추천 안내 응답 형식을 확인해 주세요.");
    }

    warnings.push(warning);
  }

  return {
    regions: data.ranking.map(parseRegion),
    warnings,
  };
}