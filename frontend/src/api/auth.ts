export async function requestSocialLogin(
  baseUrl: string,
  provider: "google" | "kakao",
  payload: Record<string, unknown>,
) {
  const response = await fetch(`${baseUrl}/api/auth/${provider}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`로그인 요청 실패 (${response.status})`);
  }

  return response;
}