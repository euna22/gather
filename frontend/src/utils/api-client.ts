import { BACKEND_URL } from "@/config/api";
import { getToken } from "@/utils/token";

export async function apiFetch(
  path: string,
  options: RequestInit = {},
) {
  const accessToken = await getToken();

  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  headers.set("ngrok-skip-browser-warning", "true");
  headers.set("Content-Type", "application/json");

  if(accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  return fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers,

    // 기존 쿠키 인증도 전환 기간에는 유지
    credentials: "include",
  });
}
