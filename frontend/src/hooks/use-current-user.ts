import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

// 현재 로컬에서 실행 중인 백엔드 주소
const BACKEND_URL = "http://localhost:8080";

type CurrentUser = {
  userId: number;
  name: string | null;
  email: string | null;
  createdAt: string | null;
};

type UserState = {
  user: CurrentUser | null;
  loading: boolean;
  error: string | null;
};

export function useCurrentUser() {
  const [state, setState] = useState<UserState>({
    user: null,
    loading: true,
    error: null,
  });

  // 화면을 열거나 다시 돌아올 때 사용자 정보를 조회
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();

      setState({
        user: null,
        loading: true,
        error: null,
      });

      async function loadCurrentUser() {
        try {
          const response = await fetch(`${BACKEND_URL}/api/users/me`, {
            method: "GET",

            // 로그인할 때 발급된 HttpOnly 쿠키를 함께 전송
            credentials: "include",
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          });

          if (response.status === 401 || response.status === 403) {
            throw new Error("로그인 정보를 확인할 수 없어요. 다시 로그인해 주세요.");
          }

          if (!response.ok) {
            throw new Error(
              `사용자 정보를 불러오지 못했어요. (${response.status})`,
            );
          }

          const data: unknown = await response.json();

          if (!isCurrentUser(data)) {
            throw new Error("사용자 정보의 응답 형식을 확인해 주세요.");
          }

          if (!controller.signal.aborted) {
            setState({
              user: data,
              loading: false,
              error: null,
            });
          }
        } catch (error: unknown) {
          // 다른 화면으로 이동하면서 취소된 요청은 무시
          if (controller.signal.aborted) {
            return;
          }

          setState({
            user: null,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "사용자 정보를 불러오지 못했어요.",
          });
        }
      }

      void loadCurrentUser();

      return () => {
        controller.abort();
      };
    }, []),
  );

  return state;
}

// 백엔드 응답이 필요한 사용자 정보 형식인지 확인
function isCurrentUser(value: unknown): value is CurrentUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const user = value as Record<string, unknown>;

  return (
    typeof user.userId === "number" &&
    (typeof user.name === "string" || user.name === null) &&
    (typeof user.email === "string" || user.email === null) &&
    (typeof user.createdAt === "string" || user.createdAt === null)
  );
}