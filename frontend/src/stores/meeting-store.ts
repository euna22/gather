import { useSyncExternalStore } from "react";

export type Meeting = {
  id: string;
  title: string;
  participantCount: number;
};

let meetings: Meeting[] = [];
let nextId = 1;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Meeting[] {
  return meetings;
}

// 일정 목록이 바뀌면 이 함수를 사용하는 화면도 갱신돼요.
export function useMeetings(): Meeting[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// 프론트 테스트용 일정 생성
export function createMeeting(title: string): Meeting {
  const trimmedTitle = title.trim();

  if (!trimmedTitle || trimmedTitle.length > 30) {
    throw new Error("일정 이름은 1~30자로 입력해 주세요.");
  }

  const meeting: Meeting = {
    id: `local-${nextId++}`,
    title: trimmedTitle,
    participantCount: 1,
  };

  // 새로 만든 일정이 목록 맨 위에 표시됩니다.
  meetings = [meeting, ...meetings];

  listeners.forEach((listener) => listener());

  return meeting;
}