import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  createCandidateApi, deleteCandidateApi, getCandidatesApi,
  updateCandidateApi, validateCandidate,
  type CandidateInput, type RegionCandidate,
} from "@/api/region-candidates";

type State = {
  candidates: RegionCandidate[];
  loading: boolean;
  ready: boolean;
  error: string | null;
};

export function useRegionCandidates(meetingId: string | undefined) {
  const [state, setState] = useState<State>({ candidates: [], loading: true, ready: false, error: null });
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const generation = useRef(0);
  const locked = useRef(false);
  const reload = useCallback(() => {
    if (!locked.current) setReloadKey((n) => n + 1);
  }, []);

  useFocusEffect(useCallback(() => {
    const current = ++generation.current;
    const controller = new AbortController();
    setState({ candidates: [], loading: true, ready: false, error: null });
    async function load() {
      try {
        if (!meetingId) throw new Error("모임 정보가 없어요. 일정 관리에서 다시 들어와 주세요.");
        const candidates = await getCandidatesApi(meetingId, controller.signal);
        if (generation.current === current) {
          setState({ candidates, loading: false, ready: true, error: null });
        }
      } catch (error: unknown) {
        if (generation.current === current && !controller.signal.aborted) {
          setState({ candidates: [], loading: false, ready: false,
            error: error instanceof Error ? error.message : "후보 목록을 불러오지 못했어요." });
        }
      }
    }
    void load();
    return () => { ++generation.current; controller.abort(); };
  }, [meetingId, reloadKey]));

  async function change(action: "add" | "edit" | "delete", input?: CandidateInput, regionId?: string): Promise<boolean> {
    if (locked.current || !meetingId || !state.ready) return false;
    locked.current = true;
    setBusy(true);
    const current = generation.current;
    let requestStarted = false;
    try {
      let body: CandidateInput | undefined;
      if (action !== "delete") {
        if (!input) throw new Error("후보 정보를 입력해 주세요.");
        body = validateCandidate(input);
        // 현재 화면에서 확인 가능한 동일 이름의 중복 추가를 방지합니다.
        // 여러 사용자의 동시 등록까지 막으려면 서버에도 중복 검사가 필요합니다.
        if (state.candidates.some((c) => c.regionId !== regionId && c.regionName.trim() === body?.regionName)) {
          throw new Error("같은 이름의 후보가 이미 있어요.");
        }
      }
      if (action !== "add" && !regionId) throw new Error("후보 ID가 없어요.");
      requestStarted = true;
      if (action === "delete") {
        await deleteCandidateApi(meetingId, regionId!);
        if (generation.current === current) {
          setState((s) => ({ ...s, error: null, candidates: s.candidates.filter((c) => c.regionId !== regionId) }));
        }
      } else {
        const saved = action === "add"
          ? await createCandidateApi(meetingId, body!)
          : await updateCandidateApi(meetingId, regionId!, body!);
        if (generation.current === current) {
          setState((s) => ({ ...s, error: null, candidates: action === "add"
            ? [...s.candidates, saved]
            : s.candidates.map((c) => c.regionId === saved.regionId ? saved : c) }));
        }
      }
      return generation.current === current;
    } catch (error: unknown) {
      if (generation.current === current) {
        const message = error instanceof Error ? error.message : "후보를 변경하지 못했어요.";
        setState((s) => ({ ...s, ready: !requestStarted,
          error: requestStarted
            ? `${message} 처리 여부를 확인하려면 후보 목록을 새로고침해 주세요. 자동 재시도하지 않습니다.`
            : message }));
      }
      return false;
    } finally {
      locked.current = false;
      // 화면을 다시 열었을 때도 잠금 상태가 남지 않도록 해제합니다.
      setBusy(false);
    }
  }

  return { ...state, busy, reload,
    addCandidate: (input: CandidateInput) => change("add", input),
    updateCandidate: (regionId: string, input: CandidateInput) => change("edit", input, regionId),
    removeCandidate: (regionId: string) => change("delete", undefined, regionId),
  };
}