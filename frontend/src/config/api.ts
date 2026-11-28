const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();

if (!backendUrl) {
  throw new Error("EXPO_PUBLIC_BACKEND_URL 환경변수를 설정해 주세요.");
}

export const BACKEND_URL = backendUrl.replace(/\/+$/, "");