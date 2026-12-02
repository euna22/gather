import { BACKEND_URL } from "@/config/api";

export async function deleteMeetingApi(meetingId: string): Promise<void> {
  if (!/^[1-9][0-9]*$/.test(meetingId)) {
    throw new Error("모임 ID를 확인해 주세요.");
  }

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api/meetings/${meetingId}`, {
      method: "DELETE",
      credentials: "include",
      headers: { Accept: "application/json, text/plain" },
      redirect: "error",
    });
  } catch {
    throw new Error("삭제 결과를 확인하지 못했어요. 홈에서 모임 목록을 확인해 주세요.");
  }

  if (response.ok) return;

  if (response.status === 401) {
    throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
  }
  if (response.status === 403) throw new Error("모임을 삭제할 권한이 없어요.");
  if (response.status === 404) throw new Error("모임을 찾을 수 없어요.");

  // 컨트롤러는 모임장 권한이나 존재 여부 오류를 400과 문자열로 반환합니다.
  if (response.status === 400) {
    const message = (await response.text().catch(() => "")).trim();
    if (message && message.length <= 300 && !message.startsWith("<")) {
      throw new Error(message);
    }
  }

  throw new Error(`모임을 삭제하지 못했어요. (${response.status})`);
}
