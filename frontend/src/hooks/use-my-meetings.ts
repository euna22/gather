import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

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

  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();

      setState({
        meetings: [],
        loading: true,
        error: null,
      });

      async function loadMeetings() {
        try {
          const meetings = await getMyMeetingsApi(controller.signal);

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

          setState({
            meetings: [],
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "모임 목록을 불러오지 못했어요.",
          });
        }
      }

      void loadMeetings();

      return () => {
        controller.abort();
      };
    }, [reloadKey]),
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