// 기존 코드에서 이 값을 참조하는 경우를 위해 유지합니다.
// 이제 모임 생성과 상세 조회는 실제 백엔드를 사용합니다.
export const USE_MOCK_API = false;

const BACKEND_URL = "http://localhost:8080";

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

  throw new Error("모임 응답의 ID 형식을 확인해 주세요.");
}

function parseMeeting(
  value: unknown,
  idField: "id" | "meetingId",
): Meeting {
  if (!isRecord(value) || typeof value.title !== "string") {
    throw new Error("모임 응답 형식을 확인해 주세요.");
  }

  let participantCount: number | null = null;

  if (
    value.participantCount !== undefined &&
    value.participantCount !== null
  ) {
    if (
      typeof value.participantCount !== "number" ||
      !Number.isInteger(value.participantCount) ||
      value.participantCount < 1
    ) {
      throw new Error("참여자 수의 응답 형식을 확인해 주세요.");
    }

    participantCount = value.participantCount;
  }

  return {
    id: parseId(value[idField]),
    title: value.title,
    participantCount,
  };
}

async function readResponse(response: Response): Promise<unknown> {
  if (response.status === 401) {
    throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
  }

  if (response.status === 403) {
    throw new Error("이 요청을 처리할 권한이 없어요.");
  }

  if (response.status === 404) {
    throw new Error("모임을 찾을 수 없어요.");
  }

  if (!response.ok) {
    throw new Error(`모임 요청에 실패했어요. (${response.status})`);
  }

  try {
    return await response.json();
  } catch {
    throw new Error("서버 응답이 올바른 JSON 형식이 아니에요.");
  }
}

// 현재 백엔드:
// POST /api/meetings?userId=사용자ID
// Body: { title: "일정 이름" }
export async function createMeetingApi(
  meetingName: string,
  userId: number,
): Promise<Meeting> {
  const title = meetingName.trim();

  if (!title || title.length > 30) {
    throw new Error("일정 이름은 1~30자로 입력해 주세요.");
  }

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error("로그인 사용자 정보를 확인해 주세요.");
  }

  // POST 요청은 오류가 발생해도 자동 재시도하지 않습니다.
  // 서버에서는 이미 저장됐을 가능성이 있기 때문입니다.
  try {
    const response = await fetch(
      `${BACKEND_URL}/api/meetings?userId=${encodeURIComponent(String(userId))}`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ title }),
      },
    );

    const data = await readResponse(response);

    // 현재 생성 API는 Meetings 엔티티를 반환하므로 id를 읽습니다.
    return parseMeeting(data, "id");
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "서버와 통신하지 못했어요.";

    throw new Error(
      `${message} 생성 완료 여부를 확인하지 못했어요. ` +
        "서버에 이미 저장됐을 수 있으니 반복해서 생성하기 전에 확인해 주세요.",
    );
  }
}

// 현재 제공된 백엔드에는 내 모임 목록 API가 없습니다.
// 전체 모임 API를 내 모임 목록으로 대신 사용하지 않습니다.
export async function getMyMeetingsApi(
  signal?: AbortSignal,
): Promise<Meeting[]> {
  if (signal?.aborted) {
    throw new Error("요청이 취소되었습니다.");
  }

  throw new Error(
    "내 모임 목록은 아직 연결되지 않았어요. " +
      "모임 생성과 상세 조회는 사용할 수 있어요.",
  );
}

// 현재 백엔드:
// GET /api/meetings/{meetingId}
export async function getMeetingApi(
  meetingId: string,
  signal?: AbortSignal,
): Promise<Meeting> {
  const id = meetingId.trim();

  if (!/^[1-9]\d*$/.test(id)) {
    throw new Error(
      "실제 모임 ID가 필요해요. 기존 mock 모임 대신 새 모임을 만들어 주세요.",
    );
  }

  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${encodeURIComponent(id)}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
      signal,
    },
  );

  const data = await readResponse(response);
  const meeting = parseMeeting(data, "meetingId");

  if (meeting.id !== id) {
    throw new Error("요청한 모임과 응답의 모임 ID가 달라요.");
  }

  return meeting;
}