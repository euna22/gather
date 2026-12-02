import { BACKEND_URL } from "@/config/api";

export async function joinMeetingApi(
  inviteCode: string,
  participantName?: string,
  credentials: "include" | "omit" = "include",
): Promise<void> {
  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/meetings/join`, {
      method: "POST",
      credentials,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      redirect: "error",
      body: JSON.stringify({ inviteCode, participantName }),
    });
  } catch {
    throw new Error("참여 결과를 확인하지 못했어요. 다시 제출하기 전에 모임장에게 참여 여부를 확인해 주세요.");
  }

  if (response.status === 404) throw new Error("유효하지 않은 초대코드예요. 모임장에게 최신 코드를 확인해 주세요.");
  if (response.status === 400) throw new Error("초대코드와 닉네임을 확인해 주세요.");
  if (response.status === 401 || response.status === 403) {
    throw new Error("참여 인증을 확인하지 못했어요. 로그인 상태를 확인해 주세요.");
  }
  if (!response.ok) throw new Error("모임에 참여하지 못했어요. 잠시 후 다시 시도해 주세요.");

  const data: unknown = await response.json().catch(() => null);
  if (typeof data !== "object" || !data || Array.isArray(data) || !Object.keys(data).length) {
    throw new Error("참여 결과를 확인하지 못했어요. 모임장에게 참여 여부를 확인해 주세요.");
  }
}
