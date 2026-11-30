import { BACKEND_URL } from "@/config/api";

export type AvailabilityTimeRangeRequest = {
  startMinute: number;
  endMinute: number;
};

export type AvailabilityDateRequest = {
  date: string;
  timeRanges: AvailabilityTimeRangeRequest[];
};

export type ConfirmScheduleRequest = {
  date: string;
  startMinute: number;
  endMinute: number;
};

export type ConfirmedSchedule = {
  meetingId: number;
  date: string;
  startMinute: number;
  endMinute: number;
  confirmedAt: string;
};

export type ParticipantAvailability = {
  date: string;
  timeRanges: {
    startMinute: number;
    endMinute: number;
  }[];
};

export type ScheduleParticipant = {
  memberId: number;
  name: string;
  isMe: boolean;
  isOwner: boolean;
  availabilities: ParticipantAvailability[];
};

export type AvailabilityRequest = {
  availabilities: AvailabilityDateRequest[];
};

export type TimeRange = {
  start: number;
  end: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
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

export function convertToAvailabilityRequest(
  myDays: Record<string, TimeRange[]>
): AvailabilityRequest {
  return {
    availabilities: Object.entries(myDays)
      // 빈 시간대 날짜 제거
      .filter(([_, ranges]) => ranges.length > 0)
      .map(([date, ranges]) => ({
        date,
        timeRanges: ranges.map((range) => ({
          startMinute: range.start,
          endMinute: range.end,
        })),
      })),
  };
}

export async function getAvailabilityApi(meetingId: string) {
  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${meetingId}/availability`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error("참여자 가능 시간을 불러오지 못했습니다.");
  }

  return response.json();
}

export async function updateAvailabilityApi(meetingId: string, input: AvailabilityRequest) {
  const response = await fetch(`${BACKEND_URL}/api/meetings/${meetingId}/availability`, {
    method: "PUT", credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if(!response.ok) {
    const message = await response.text();
    throw new Error(message || "가능한 시간 저장에 실패했습니다.");
  }

  return readResponse(response);
}

export async function getConfirmedScheduleApi(meetingId: string) {
  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${meetingId}/schedule/confirm`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
    },
  );

  if(response.status === 404 || response.status === 204) {
    return null;
  }

  if (!response.ok) {
    throw new Error("확정된 일정을 불러오지 못했습니다.");
  }

  return response.json();
}

export async function confirmScheduleApi(
  meetingId: string | number,
  request: ConfirmScheduleRequest
): Promise<ConfirmedSchedule> {
  const response = await fetch(
    `${BACKEND_URL}/api/meetings/${meetingId}/schedule/confirm`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(request),
    }
  );

  return readResponse(response) as Promise<ConfirmedSchedule>;
}