import { useSyncExternalStore } from "react";

export type RegionCandidate = {
  regionName: string;
  lat: number;
  lng: number;
};

const candidatesByMeeting = new Map<
  string,
  readonly RegionCandidate[]
>();

const EMPTY_CANDIDATES: readonly RegionCandidate[] = [];
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function getCandidates(
  meetingId: string | undefined,
): readonly RegionCandidate[] {
  if (!meetingId) {
    return EMPTY_CANDIDATES;
  }

  return candidatesByMeeting.get(meetingId) ?? EMPTY_CANDIDATES;
}

// 현재 모임의 후보 목록을 화면에서 구독합니다.
export function useRegionCandidates(
  meetingId: string | undefined,
): readonly RegionCandidate[] {
  return useSyncExternalStore(
    subscribe,
    () => getCandidates(meetingId),
    () => EMPTY_CANDIDATES,
  );
}

// 같은 모임에서 이름이 같은 지역은 한 번만 추가합니다.
export function addRegionCandidate(
  meetingId: string,
  candidate: RegionCandidate,
): void {
  if (!meetingId.trim()) {
    throw new Error("모임 정보가 없어요. 일정 관리에서 다시 들어와 주세요.");
  }

  const regionName = candidate.regionName.trim();

  if (
    !regionName ||
    !Number.isFinite(candidate.lat) ||
    !Number.isFinite(candidate.lng) ||
    candidate.lat < -90 ||
    candidate.lat > 90 ||
    candidate.lng < -180 ||
    candidate.lng > 180
  ) {
    throw new Error("후보 지역의 이름과 좌표를 확인해 주세요.");
  }

  const current = getCandidates(meetingId);

  if (current.some((item) => item.regionName === regionName)) {
    return;
  }

  candidatesByMeeting.set(meetingId, [
    ...current,
    {
      regionName,
      lat: candidate.lat,
      lng: candidate.lng,
    },
  ]);

  notifyListeners();
}

export function removeRegionCandidate(
  meetingId: string,
  regionName: string,
): void {
  const current = getCandidates(meetingId);

  const next = current.filter(
    (candidate) => candidate.regionName !== regionName,
  );

  if (next.length === current.length) {
    return;
  }

  candidatesByMeeting.set(meetingId, next);
  notifyListeners();
}