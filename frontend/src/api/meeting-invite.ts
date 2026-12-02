import { BACKEND_URL } from "@/config/api";

export async function issueMeetingInviteCode(meetingId: string): Promise<string> {
  if (!/^[1-9][0-9]*$/.test(meetingId)) {
    throw new Error("모임 ID를 확인해 주세요.");
  }

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api/meetings/${meetingId}/invite`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json, text/plain" },
      redirect: "error",
    });
  } catch {
    throw new Error("발급 결과를 확인하지 못했어요. 다시 발급하면 기존 코드는 사용할 수 없어요.");
  }

  if (response.status === 401) throw new Error("로그인 후 초대코드를 발급해 주세요.");
  if (response.status === 403) throw new Error("모임장만 초대코드를 발급할 수 있어요.");
  if (response.status === 404) throw new Error("모임을 찾을 수 없어요.");

  if (!response.ok) {
    if (response.status === 400) {
      const message = (await response.text().catch(() => "")).trim();
      if (message && message.length <= 200 && !message.startsWith("<")) {
        throw new Error(message);
      }
    }
    throw new Error("초대코드를 발급하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  const data: unknown = await response.json().catch(() => null);
  if (
    typeof data !== "object" ||
    data === null ||
    !("meetingId" in data) ||
    String(data.meetingId) !== meetingId ||
    !("inviteCode" in data) ||
    typeof data.inviteCode !== "string" ||
    !data.inviteCode.trim()
  ) {
    throw new Error("발급 결과를 확인하지 못했어요. 다시 발급하면 기존 코드는 사용할 수 없어요.");
  }

  return data.inviteCode.trim();
}
