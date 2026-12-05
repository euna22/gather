import { BACKEND_URL } from "@/config/api";

export type JoinMeetingResult = {
  meetingId: number;
  guest: boolean;
  participantToken?: string;
};

type JoinCredentials = "include" | "omit";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMeetingId(value: unknown): number | null {
  const id =
    typeof value === "string" && /^[1-9]\d*$/.test(value)
      ? Number(value)
      : value;

  if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) {
    return id;
  }

  return null;
}

export async function joinMeetingApi(
  inviteCode: string,
  participantName?: string,
  credentials: JoinCredentials = "include",
): Promise<JoinMeetingResult> {
  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/meetings/join`, {
      method: "POST",
      credentials,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      redirect: "error",
      body: JSON.stringify({ inviteCode, participantName }),
    });
  } catch {
    throw new Error(
      "참여 결과를 확인하지 못했어요. 다시 제출하기 전에 모임장에게 참여 여부를 확인해 주세요.",
    );
  }

  if (response.status === 400) {
    throw new Error("초대 코드와 닉네임을 확인해 주세요.");
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("이 모임에 참여할 권한을 확인하지 못했어요.");
  }

  if (response.status === 404) {
    throw new Error("유효하지 않은 초대 코드예요. 모임장에게 최신 코드를 확인해 주세요.");
  }

  if (!response.ok) {
    throw new Error(`모임에 참여하지 못했어요. (${response.status})`);
  }

  const data: unknown = await response.json().catch(() => null);

  if (!isRecord(data)) {
    throw new Error(
      "참여 응답을 읽지 못했어요. 다시 제출하기 전에 모임장에게 참여 여부를 확인해 주세요.",
    );
  }

  const meetingId = readMeetingId(data.meetingId);

  if (meetingId === null) {
    throw new Error(
      "참여 요청은 성공했지만 모임 ID를 받지 못해 일정 관리를 열 수 없어요.",
    );
  }

  if (typeof data.guest !== "boolean") {
    throw new Error(
      "참여 요청은 성공했지만 참여자 유형을 확인하지 못했어요.",
    );
  }

  if (data.guest) {
    const token = data.participantToken;

    if (typeof token !== "string" || !token.trim()) {
      throw new Error(
        "비회원으로 참여했지만 참여 토큰을 받지 못해 일정 관리를 열 수 없어요.",
      );
    }

    return { meetingId, guest: true, participantToken: token };
  }

  return { meetingId, guest: false };
}