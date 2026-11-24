const BACKEND_URL = "http://localhost:8080";

export type CandidateInput = {
  regionName: string;
  latitude: number;
  longitude: number;
};

export type RegionCandidate = CandidateInput & {
  regionId: string;
  meetingId: string;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function id(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return value;
  throw new Error("실제 DB에 저장된 모임·후보 ID가 필요해요.");
}

export function validateCandidate(input: CandidateInput): CandidateInput {
  const regionName = input.regionName.trim();
  if (!regionName) throw new Error("지역 이름을 입력해 주세요.");
  if (!Number.isFinite(input.latitude) || Math.abs(input.latitude) > 90) {
    throw new Error("위도는 -90부터 90 사이의 숫자로 입력해 주세요.");
  }
  if (!Number.isFinite(input.longitude) || Math.abs(input.longitude) > 180) {
    throw new Error("경도는 -180부터 180 사이의 숫자로 입력해 주세요.");
  }
  return { regionName, latitude: input.latitude, longitude: input.longitude };
}

function parseCandidate(value: unknown, meetingId: string): RegionCandidate {
  if (!record(value) || typeof value.regionName !== "string" ||
      typeof value.latitude !== "number" || typeof value.longitude !== "number") {
    throw new Error("후보 지역 응답 형식을 확인해 주세요.");
  }
  const parsedMeetingId = id(value.meetingId);
  if (parsedMeetingId !== meetingId) throw new Error("응답의 모임 ID가 달라요.");
  return {
    ...validateCandidate({ regionName: value.regionName, latitude: value.latitude, longitude: value.longitude }),
    regionId: id(value.regionId),
    meetingId: parsedMeetingId,
  };
}

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* 아래에서 처리 */ }
  if (!response.ok) {
    if (response.status === 401) throw new Error("로그인이 필요해요.");
    if (response.status === 403) throw new Error("해당 모임의 참여 권한을 확인해 주세요.");
    if (response.status === 404) throw new Error("모임 또는 후보 지역을 찾을 수 없어요.");
    let message = "";
    if (record(data)) {
      for (const field of ["detail", "message"]) {
        if (typeof data[field] === "string" && data[field].trim()) {
          message = data[field];
          break;
        }
      }
    } else if (text && !text.trim().startsWith("<") && text.length <= 300) {
      message = text;
    }
    throw new Error(message || `후보 요청 실패 (${response.status}). 투표가 시작된 모임은 후보를 변경할 수 없어요.`);
  }
  return data;
}

function endpoint(meetingId: string, regionId?: string): string {
  return `${BACKEND_URL}/api/meetings/${id(meetingId)}/candidates${regionId ? `/${id(regionId)}` : ""}`;
}

export async function getCandidatesApi(meetingId: string, signal?: AbortSignal): Promise<RegionCandidate[]> {
  const response = await fetch(endpoint(meetingId), {
    credentials: "include", headers: { Accept: "application/json" }, signal,
  });
  const data = await readResponse(response);
  if (!Array.isArray(data)) throw new Error("후보 목록 응답이 배열이 아니에요.");
  return data.map((item) => parseCandidate(item, meetingId));
}

export async function createCandidateApi(meetingId: string, input: CandidateInput): Promise<RegionCandidate> {
  const body = validateCandidate(input);
  const response = await fetch(endpoint(meetingId), {
    method: "POST", credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parseCandidate(await readResponse(response), meetingId);
}

export async function updateCandidateApi(meetingId: string, regionId: string, input: CandidateInput): Promise<RegionCandidate> {
  const body = validateCandidate(input);
  const response = await fetch(endpoint(meetingId, regionId), {
    method: "PATCH", credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    // 현재 서버의 직접 수정 규칙에 맞춰 직접 등록 후보로 처리합니다.
    body: JSON.stringify({ ...body, isRecommendation: false }),
  });
  const candidate = parseCandidate(await readResponse(response), meetingId);
  if (candidate.regionId !== regionId) throw new Error("응답의 후보 ID가 달라요.");
  return candidate;
}

export async function deleteCandidateApi(meetingId: string, regionId: string): Promise<void> {
  const response = await fetch(endpoint(meetingId, regionId), {
    method: "DELETE", credentials: "include", headers: { Accept: "application/json" },
  });
  await readResponse(response);
}