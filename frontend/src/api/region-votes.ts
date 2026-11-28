import { BACKEND_URL } from "@/config/api";
const TIMEOUT_MS = 20_000;

export type VoteStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
export type RegionVote = {
  regionId: string;
  regionName: string;
  voteCount: number;
  votePercentage: number;
};
export type VoteSnapshot = {
  meetingId: string;
  voteStatus: VoteStatus;
  totalVotes: number;
  regions: RegionVote[];
};
export type VoteConfirmation = {
  meetingId: string;
  confirmedRegionId: string;
  confirmedRegionName: string;
  voteStatus: "COMPLETED";
};

function record(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}
function id(v: unknown): string {
  if (typeof v === "number" && Number.isSafeInteger(v) && v > 0)
    return String(v);
  if (typeof v === "string" && /^[1-9]\d*$/.test(v)) return v;
  throw new Error("실제 DB 모임·후보 ID가 필요해요.");
}
function count(v: unknown): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
}
function status(v: unknown): v is VoteStatus {
  return v === "NOT_STARTED" || v === "IN_PROGRESS" || v === "COMPLETED";
}
function parseSnapshot(v: unknown, meetingId: string): VoteSnapshot {
  if (
    !record(v) ||
    !status(v.voteStatus) ||
    !count(v.totalVotes) ||
    !Array.isArray(v.regions)
  ) {
    throw new Error("투표 현황 응답 형식을 확인해 주세요.");
  }
  if (id(v.meetingId) !== meetingId)
    throw new Error("응답의 모임 ID가 달라요.");
  const regions: RegionVote[] = v.regions.map((r: unknown) => {
    if (
      !record(r) ||
      typeof r.regionName !== "string" ||
      !count(r.voteCount) ||
      typeof r.votePercentage !== "number" ||
      !Number.isFinite(r.votePercentage) ||
      r.votePercentage < 0 ||
      r.votePercentage > 100
    ) {
      throw new Error("후보별 투표 현황의 응답 형식을 확인해 주세요.");
    }
    return {
      regionId: id(r.regionId),
      regionName: r.regionName,
      voteCount: r.voteCount,
      votePercentage: r.votePercentage,
    };
  });
  if (new Set(regions.map((r) => r.regionId)).size !== regions.length) {
    throw new Error("투표 현황에 중복된 후보 ID가 있어요.");
  }
  return {
    meetingId,
    voteStatus: v.voteStatus,
    totalVotes: v.totalVotes,
    regions,
  };
}

// 투표 시작/투표하기는 본문 없는 200 응답이므로 JSON을 강제로 읽지 않습니다.
async function request(
  meetingId: string,
  suffix: string,
  method: "GET" | "POST",
  body?: object,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = `${BACKEND_URL}/api/meetings/${id(meetingId)}/votes${suffix}`;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  let timedOut = false;
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      credentials: "include",
      signal: controller.signal,
      headers: body
        ? { Accept: "application/json", "Content-Type": "application/json" }
        : { Accept: "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    let data: unknown = null;
    if (text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        if (response.ok)
          throw new Error("서버 응답이 올바른 JSON 형식이 아니에요.");
      }
    }
    if (!response.ok) {
      if (response.status === 401) throw new Error("로그인이 필요해요.");
      if (response.status === 403)
        throw new Error("해당 모임의 참여 권한을 확인해 주세요.");
      if (response.status === 404)
        throw new Error("모임 또는 투표 API를 찾을 수 없어요.");
      let message = "";
      if (record(data)) {
        for (const field of ["detail", "message"]) {
          const value = data[field];
          if (typeof value === "string" && value.trim()) {
            message = value;
            break;
          }
        }
      } else if (
        text.trim() &&
        !text.trim().startsWith("<") &&
        text.length <= 300
      ) {
        message = text;
      }
      throw new Error(
        message ||
          `투표 요청 실패 (${response.status}). 현황을 새로고침한 뒤 확인해 주세요.`,
      );
    }
    return data;
  } catch (error: unknown) {
    if (timedOut) throw new Error("서버 응답 대기 시간이 초과됐어요.");
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function getVoteStatusApi(
  meetingId: string,
  signal?: AbortSignal,
): Promise<VoteSnapshot> {
  return parseSnapshot(
    await request(meetingId, "", "GET", undefined, signal),
    meetingId,
  );
}

export async function getVoteResultApi(
  meetingId: string,
  signal?: AbortSignal,
): Promise<VoteConfirmation> {
  const value = await request(meetingId, "/result", "GET", undefined, signal);

  if (
    !record(value) ||
    !record(value.region) ||
    typeof value.region.regionName !== "string" ||
    !value.region.regionName.trim()
  ) {
    throw new Error("확정 지역 응답 형식을 확인해 주세요.");
  }
  if (id(value.meetingId) !== meetingId) {
    throw new Error("확정 지역 응답의 모임 ID가 달라요.");
  }

  return {
    meetingId,
    confirmedRegionId: id(value.region.id),
    confirmedRegionName: value.region.regionName.trim(),
    voteStatus: "COMPLETED",
  };
}
export async function startVotingApi(meetingId: string): Promise<void> {
  // 노션 표의 PATCH가 아니라 실제 컨트롤러의 POST에 맞춥니다.
  await request(meetingId, "/start", "POST");
}
export async function voteForRegionApi(
  meetingId: string,
  regionId: string,
): Promise<void> {
  const value = Number(id(regionId));
  if (!Number.isSafeInteger(value))
    throw new Error("후보 ID가 안전한 숫자 범위를 벗어났어요.");
  await request(meetingId, "", "POST", { regionId: value });
}
export async function confirmVotingApi(
  meetingId: string,
): Promise<VoteConfirmation> {
  const v = await request(meetingId, "/confirm", "POST");
  if (
    !record(v) ||
    v.voteStatus !== "COMPLETED" ||
    typeof v.confirmedRegionName !== "string"
  ) {
    throw new Error("투표 확정 응답 형식을 확인해 주세요.");
  }
  if (id(v.meetingId) !== meetingId)
    throw new Error("확정 응답의 모임 ID가 달라요.");
  return {
    meetingId,
    voteStatus: "COMPLETED",
    confirmedRegionId: id(v.confirmedRegionId),
    confirmedRegionName: v.confirmedRegionName,
  };
}