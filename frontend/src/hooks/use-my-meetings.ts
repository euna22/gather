import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import {
  getMeetingApi,
  getMyMeetingsApi,
  type Meeting,
} from "@/api/meetings";

type ListState = {
  meetings: Meeting[];
  loading: boolean;
  error: string | null;
};

type DetailState = {
  meeting: Meeting | null;
  loading: boolean;
  error: string | null;
};

// 홈 화면에서 사용하는 목록 조회
export function useMyMeetings() {
  const [state, setState] = useState<ListState>({
    meetings: [],
    loading: true,
    error: null,
  });

  const controllerRef = useRef<AbortController | null>(null);

  // 실제 API 조회 함수
  const fetchMeetings = useCallback(async () => {
    // 이전 요청이 진행 중이면 취소
    controllerRef.current?.abort();

    const controller = new AbortController();
    controllerRef.current = controller;

    setState((prev) => ({
      ...prev,
      loading: true,
      error: null,
    }));

    try {
      const meetings = await getMyMeetingsApi(
          undefined,
          controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      setState({
        meetings,
        loading: false,
        error: null,
      });
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      setState((prev) => ({
        ...prev,
        loading: false,
        error:
            error instanceof Error
                ? error.message
                : "모임 목록을 불러오지 못했어요.",
      }));
    }
  }, []);

  // 새로고침 버튼에서 직접 호출
  const reload = useCallback(() => {
    void fetchMeetings();
  }, [fetchMeetings]);

  // 홈 화면 진입 / 홈 화면으로 복귀할 때 조회
  useFocusEffect(
      useCallback(() => {
        void fetchMeetings();

        return () => {
          controllerRef.current?.abort();
        };
      }, [fetchMeetings]),
  );

  return { ...state, reload };
}

// 일정 관리 화면에서 사용하는 상세 조회
export function useMeeting(meetingId: string | undefined) {
  const [state, setState] = useState<DetailState>({
    meeting: null,
    loading: true,
    error: null,
  });

  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();

      setState({
        meeting: null,
        loading: true,
        error: null,
      });

      async function loadMeeting() {
        try {
          if (!meetingId) {
            throw new Error(
              "모임 ID가 없어요. 홈에서 모임을 다시 선택해 주세요.",
            );
          }

          const meeting = await getMeetingApi(
            meetingId,
            controller.signal,
          );

          if (controller.signal.aborted) {
            return;
          }

          setState({
            meeting,
            loading: false,
            error: null,
          });
        } catch (error: unknown) {
          if (controller.signal.aborted) {
            return;
          }

          setState({
            meeting: null,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "일정을 불러오지 못했어요.",
          });
        }
      }

      void loadMeeting();

      return () => {
        controller.abort();
      };
    }, [meetingId, reloadKey]),
  );

  return { ...state, reload };
}