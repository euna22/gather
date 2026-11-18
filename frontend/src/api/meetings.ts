export const USE_MOCK_API = true;

const BACKEND_URL = "http://localhost:8080";

export type Meeting = {
  id: string;
  title: string;
  participantCount: number;
};

// 화면 테스트용 임시 데이터.
// 새로고침하면 초기화되며 계정별로 구분하지 않습니다.
let mockMeetings: Meeting[] = [];
let nextMockId = 1;

// 로딩 화면도 확인할 수 있도록 짧은 응답 시간을 둡니다.
async function waitForMockResponse(signal?: AbortSignal): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 250);
  });

  if (signal?.aborted) {
    throw new Error("요청이 취소되었습니다.");
  }
}

// 백엔드 응답을 화면에서 사용하는 형식으로 변환합니다.
function parseMeeting(value: unknown): Meeting {
  if (typeof value !== "object" || value === null) {
    throw new Error("모임 응답 형식을 확인해 주세요.");
  }

  const data = value as Record<string, unknown>;

  const validId =
    (typeof data.meetingId === "number" &&
      Number.isSafeInteger(data.meetingId) &&
      data.meetingId > 0) ||
    (typeof data.meetingId === "string" &&
      data.meetingId.trim().length > 0);

  if (
    !validId ||
    typeof data.title !== "string" ||
    typeof data.participantCount !== "number" ||
    !Number.isInteger(data.participantCount) ||
    data.participantCount < 1
  ) {
    throw new Error("모임 응답 형식을 확인해 주세요.");
  }

  return {
    id: String(data.meetingId),
    title: data.title,
    participantCount: data.participantCount,
  };
}

async function readResponse(response: Response): Promise<unknown> {
  if (response.status === 401 || response.status === 403) {
    throw new Error(
      "로그인 또는 모임 접근 권한을 확인해 주세요.",
    );
  }

  if (response.status === 404) {
    throw new Error("모임을 찾을 수 없어요.");
  }

  if (!response.ok) {
    throw new Error(`모임 요청에 실패했어요. (${response.status})`);
  }

  return response.json();
}

// 모임 생성
export async function createMeetingApi(
  meetingName: string,
): Promise<Meeting> {
  const title = meetingName.trim();

  if (!title || title.length > 30) {
    throw new Error("일정 이름은 1~30자로 입력해 주세요.");
  }

  if (USE_MOCK_API) {
    await waitForMockResponse();

    const meeting: Meeting = {
      id: `mock-${nextMockId++}`,
      title,
      participantCount: 1,
    };

    mockMeetings = [meeting, ...mockMeetings];

    return { ...meeting };
  }

  const response = await fetch(`${BACKEND_URL}/api/meetings`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ title }),
  });

  return parseMeeting(await readResponse(response));
}

// 내가 참여한 모임 목록 조회
export async function getMyMeetingsApi(
  signal?: AbortSignal,
): Promise<Meeting[]> {
  if (USE_MOCK_API) {
    await waitForMockResponse(signal);

    return mockMeetings.map((meeting) => ({ ...meeting }));
  }

  const response = await fetch(`${BACKEND_URL}/api/meetings/mine`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  const data = await readResponse(response);

  if (!Array.isArray(data)) {
    throw new Error("모임 목록 응답 형식을 확인해 주세요.");
  }

  return data.map(parseMeeting);
}

// 모임 상세 조회
export async function getMeetingApi(
  meetingId: string,
  signal?: AbortSignal,
): Promise<Meeting> {
  if (!meetingId.trim()) {
    throw new Error("모임 ID가 없어요. 홈에서 모임을 다시 선택해 주세요.");
  }

  if (USE_MOCK_API) {
    await waitForMockResponse(signal);

    const meeting = mockMeetings.find((item) => item.id === meetingId);

    if (!meeting) {
      throw new Error(
        "일정을 찾을 수 없어요. 테스트 데이터는 새로고침하면 사라져요. 홈에서 다시 만들어 주세요.",
      );
    }

    return { ...meeting };
  }

  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
      signal,
    },
  );

  return parseMeeting(await readResponse(response));
}