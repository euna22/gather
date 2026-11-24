import { useSyncExternalStore } from "react";

import {
  candidateKey,
  candidates,
  normalize,
  type Candidate,
  type Schedule,
  type TimeRange,
} from "@/utils/availability";

// 날짜·시간 UI 테스트용 메모리 저장소입니다.
// 실제 DB 저장이 아니므로 새로고침하거나 앱을 재시작하면 초기화됩니다.
const schedules = new Map<string, Schedule>();
const listeners = new Set<() => void>();

function getSchedule(meetingId: string): Schedule {
  const existing = schedules.get(meetingId);

  if (existing) {
    return existing;
  }

  const initial: Schedule = {
    members: [
      { id: "p1", name: "참여자 1" },
      { id: "p2", name: "참여자 2" },
      { id: "p3", name: "참여자 3" },
    ],
    ownerId: "p1",
    answers: {},
    confirmed: null,
  };

  schedules.set(meetingId, initial);

  return initial;
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useSchedule(meetingId: string): Schedule {
  return useSyncExternalStore(
    subscribe,
    () => getSchedule(meetingId),
    () => getSchedule(meetingId),
  );
}

// 특정 참여자의 특정 날짜에 등록된 시간 구간을 교체합니다.
export function saveDay(
  meetingId: string,
  memberId: string,
  date: string,
  ranges: TimeRange[],
): void {
  const current = getSchedule(meetingId);

  if (current.confirmed) {
    throw new Error("확정된 일정은 수정할 수 없어요.");
  }

  if (!current.members.some((member) => member.id === memberId)) {
    throw new Error("참여자 정보를 확인해 주세요.");
  }

  const normalized = normalize(ranges);

  const answer = {
    ...current.answers[memberId],
  };

  if (normalized.length > 0) {
    answer[date] = normalized;
  } else {
    delete answer[date];
  }

  schedules.set(meetingId, {
    ...current,
    answers: {
      ...current.answers,
      [memberId]: answer,
    },
  });

  emitChange();
}

// 테스트 관리자만 시간대를 확정할 수 있습니다.
// 실제 서비스에서는 백엔드에서도 관리자 권한을 검증해야 합니다.
export function confirmSchedule(
  meetingId: string,
  actorId: string,
  candidate: Candidate,
): void {
  const current = getSchedule(meetingId);

  if (current.ownerId !== actorId) {
    throw new Error("관리자만 일정을 확정할 수 있어요.");
  }

  if (current.confirmed) {
    throw new Error("이미 확정된 일정이에요.");
  }

  // 확정 직전에 후보가 여전히 유효한지 다시 확인합니다.
  const latest = candidates(current).find(
    (item) => candidateKey(item) === candidateKey(candidate),
  );

  if (!latest) {
    throw new Error("가능 시간이 변경됐어요. 후보를 다시 선택해 주세요.");
  }

  schedules.set(meetingId, {
    ...current,
    confirmed: latest,
  });

  emitChange();
}

// 반복 테스트를 위한 초기화입니다.
export function resetSchedule(meetingId: string): void {
  schedules.delete(meetingId);
  emitChange();
}