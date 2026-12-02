export const USE_MOCK_API = false;

import { BACKEND_URL } from "@/config/api";
import {
  getParticipantToken,
  getAllParticipantTokens,
} from "@/utils/participantToken";

export type Meeting = {
  id: string;
  title: string;
  participantCount: number | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseId(value: unknown): string {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return String(value);
  }

  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) {
    return value;
  }

  throw new Error("모임 ID의 응답 형식을 확인해 주세요.");
}

function parseMeeting(value: unknown): Meeting {
  if (!isRecord(value) || typeof value.title !== "string") {
    throw new Error("모임 응답 형식을 확인해 주세요.");
  }

  const count = value.participantCount;

  if (
    count != null &&
    (
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 1
    )
  ) {
    throw new Error("참여자 수의 응답 형식을 확인해 주세요.");
  }

  return {
    id: parseId(value.meetingId),
    title: value.title,
    participantCount: count == null ? null : count as number,
  };
}

async function readResponse(response: Response): Promise<unknown> {
  const raw = await response.text();

  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    // JSON이 아닌 오류 응답도 아래에서 처리합니다.
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
    }

    if (response.status === 403) {
      throw new Error("이 요청을 처리할 권한이 없어요.");
    }

    if (response.status === 404) {
      throw new Error("모임을 찾을 수 없어요.");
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
      message = typeof data === "string" ? data : raw.trim();
    }

    throw new Error(
      message && message.length <= 300
        ? message
        : `모임 요청에 실패했어요. (${response.status})`,
    );
  }

  if (data === null) {
    throw new Error("서버 응답을 확인하지 못했어요.");
  }

  return data;
}

// 최신 백엔드:
// POST /api/meetings
// 인증: 로그인 쿠키
// Body: { title }
// Response: { meetingId, title, createdAt }
//
// 두 번째 인자는 기존 화면 호출과의 호환용입니다.
// 실제 인증에는 사용하지 않으며 서버에도 보내지 않습니다.
export async function createMeetingApi(
  meetingName: string,
  _userId?: number,
): Promise<Meeting> {
  const title = meetingName.trim();

  if (!title || title.length > 30) {
    throw new Error("일정 이름은 1~30자로 입력해 주세요.");
  }

  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/meetings`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ title }),
    });
  } catch {
    throw new Error(
      "생성 응답을 받지 못했어요. 이미 저장됐을 수 있으니 다시 생성하기 전에 확인해 주세요.",
    );
  }

  // 서버가 명확히 거절한 요청은 서버 오류 내용을 표시합니다.
  if (!response.ok) {
    await readResponse(response);
    throw new Error("모임 생성에 실패했어요.");
  }

  // 성공 응답을 해석하지 못한 경우 자동 재생성하지 않습니다.
  try {
    return parseMeeting(await readResponse(response));
  } catch {
    throw new Error(
      "생성 응답 형식을 확인하지 못했어요. 이미 저장됐을 수 있으니 다시 생성하기 전에 확인해 주세요.",
    );
  }
}

// 제공된 최신 GET /api/meetings는 전체 모임을 반환합니다.
// 이를 로그인한 사용자의 모임 목록으로 표시하지 않습니다.

// GET /api/meetings/my
// 회원: accessToken 쿠키로 인증
// 게스트: X-Participant-Token 헤더로 인증
export async function getMyMeetingsApi(
    participantToken?: string,
    signal?: AbortSignal,
): Promise<Meeting[]> {

  // 회원 또는 게스트의 모임 목록 요청
  async function requestMeetings(
      token?: string,
  ): Promise<Meeting[] | null> {

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (token) {
      headers["X-Participant-Token"] = token;
    }

    const response = await fetch(
        `${BACKEND_URL}/api/meetings/my`,
        {
          method: "GET",
          credentials: "include",
          headers,
          signal,
        },
    );

    // 인증 실패 시 null 반환
    if (response.status === 401) {
      return null;
    }

    const data = await readResponse(response);

    if (!Array.isArray(data)) {
      throw new Error("모임 목록 응답 형식을 확인해 주세요.");
    }

    return data.map(parseMeeting);
  }

  // 1. 로그인 회원의 모임 조회
  const memberMeetings = await requestMeetings();

  // 2. 저장된 게스트 토큰 조회
  const savedTokens = await getAllParticipantTokens();

  // 3. 명시적으로 전달된 토큰도 포함
  const guestTokens = [
    ...savedTokens.map(({ token }) => token),
    ...(participantToken ? [participantToken] : []),
  ];

  // 중복 토큰 제거
  const uniqueTokens = [...new Set(guestTokens)];

  // 4. 모든 게스트 모임 조회
  const guestResults = await Promise.all(
      uniqueTokens.map((token) => requestMeetings(token)),
  );

  // 5. 회원 + 게스트 모임 합치기
  const allMeetings = [
    ...(memberMeetings ?? []),
    ...guestResults.flatMap((meetings) => meetings ?? []),
  ];

  // 6. 모임 ID 기준 중복 제거
  const uniqueMeetings = Array.from(
      new Map(
          allMeetings.map((meeting) => [
            meeting.id,
            meeting,
          ]),
      ).values(),
  );

  return uniqueMeetings;
}


// GET /api/meetings/{meetingId}
export async function getMeetingApi(
    meetingId: string,
    signal?: AbortSignal,
): Promise<Meeting> {
  const id = parseId(meetingId.trim());

  // 해당 모임의 비회원 토큰 조회
  const participantToken = await getParticipantToken(Number(id));

  const response = await fetch(
      `${BACKEND_URL}/api/meetings/${encodeURIComponent(id)}`,
      {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(participantToken
              ? { "X-Participant-Token": participantToken }
              : {}),
        },
        signal,
      },
  );

  const meeting = parseMeeting(await readResponse(response));

  if (meeting.id !== id) {
    throw new Error("요청한 모임과 응답 ID가 달라요.");
  }

  return meeting;
}

// POST /api/meetings/join
// 초대 코드로 모임 참여 (로그인 / 비로그인 공통)

export type MeetingJoinResponse = {
  meetingId: number;
  memberId: number;
  guest: boolean;
  participantName: string | null;
  participantToken: string | null;
};

export async function joinMeetingApi(
    inviteCode: string,
    participantToken?: string,
): Promise<MeetingJoinResponse> {
  const code = inviteCode.trim();

  if (!code) {
    throw new Error("초대 코드를 입력해 주세요.");
  }

  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/meetings/join`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(participantToken
            ? { "X-Participant-Token": participantToken }
            : {}),
      },
      body: JSON.stringify({
        inviteCode: code,
      }),
    });
  } catch {
    throw new Error("서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.");
  }

  const data = await readResponse(response);

  if (!isRecord(data)) {
    throw new Error("모임 참여 응답 형식을 확인해 주세요.");
  }

  const meetingId = data.meetingId;
  const memberId = data.memberId;

  if (
      typeof meetingId !== "number" ||
      !Number.isSafeInteger(meetingId) ||
      meetingId <= 0
  ) {
    throw new Error("모임 ID 응답이 올바르지 않아요.");
  }

  if (
      typeof memberId !== "number" ||
      !Number.isSafeInteger(memberId) ||
      memberId <= 0
  ) {
    throw new Error("참여자 ID 응답이 올바르지 않아요.");
  }

  if (typeof data.guest !== "boolean") {
    throw new Error("참여자 유형 응답이 올바르지 않아요.");
  }

  return {
    meetingId,
    memberId,
    guest: data.guest,
    participantName:
        typeof data.participantName === "string"
            ? data.participantName
            : null,
    participantToken:
        typeof data.participantToken === "string"
            ? data.participantToken
            : null,
  };
}
