import { useSyncExternalStore } from "react";

export const PLACE_CATEGORIES = [
  "음식점",
  "카페",
  "놀거리",
  "쇼핑",
  "기타",
  "미분류",
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export type PlaceDraft = {
  sourceUrl: string;
  name: string;
  region: string;
  category: PlaceCategory;
  memo: string;
};

export type SavedPlace = PlaceDraft & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export function emptyPlaceDraft(): PlaceDraft {
  return {
    sourceUrl: "",
    name: "",
    region: "",
    category: "미분류",
    memo: "",
  };
}

// API가 준비되기 전 사용하는 화면 테스트용 저장소입니다.
// 계정별로 구분하지 않으며 새로고침하면 초기화됩니다.
let places: SavedPlace[] = [];
let nextId = 1;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SavedPlace[] {
  return places;
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function useSavedPlaces(): SavedPlace[] {
  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );
}

// http/https 웹 링크만 허용합니다.
// instagram.com/...처럼 입력하면 https://를 붙입니다.
export function normalizePlaceUrl(input: string): string {
  const value = input.trim();

  if (!value) return "";

  if (value.length > 2048) {
    throw new Error("원문 URL은 2,048자 이하로 입력해 주세요.");
  }

  if (/\s/.test(value)) {
    throw new Error("URL에 공백이 포함되어 있어요.");
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);

  if (hasScheme && !/^https?:\/\//i.test(value)) {
    throw new Error("http 또는 https로 시작하는 웹 링크를 입력해 주세요.");
  }

  const candidate = /^https?:\/\//i.test(value)
    ? value
    : `https://${value}`;

  let parsed: URL;

  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("올바른 URL을 입력해 주세요.");
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !parsed.hostname ||
    !parsed.hostname.includes(".") ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error("올바른 웹사이트 URL을 입력해 주세요.");
  }

  const normalized = parsed.toString();

  if (normalized.length > 2048) {
    throw new Error("원문 URL이 너무 길어요.");
  }

  return normalized;
}

function validateDraft(draft: PlaceDraft): PlaceDraft {
  const name = draft.name.trim();
  const region = draft.region.trim();
  const memo = draft.memo.trim();
  const sourceUrl = normalizePlaceUrl(draft.sourceUrl);

  if (!name && !sourceUrl) {
    throw new Error("장소 이름 또는 원문 URL을 하나 이상 입력해 주세요.");
  }

  if (name.length > 80) {
    throw new Error("장소 이름은 80자 이하로 입력해 주세요.");
  }

  if (region.length > 120) {
    throw new Error("지역 또는 위치는 120자 이하로 입력해 주세요.");
  }

  if (memo.length > 500) {
    throw new Error("메모는 500자 이하로 입력해 주세요.");
  }

  if (!PLACE_CATEGORIES.includes(draft.category)) {
    throw new Error("카테고리를 확인해 주세요.");
  }

  return {
    name,
    region,
    memo,
    sourceUrl,
    category: draft.category,
  };
}

export function createSavedPlace(draft: PlaceDraft): SavedPlace {
  const validDraft = validateDraft(draft);
  const now = new Date().toISOString();

  const place: SavedPlace = {
    ...validDraft,
    id: `saved-place-${nextId++}`,
    createdAt: now,
    updatedAt: now,
  };

  places = [place, ...places];
  notify();

  return place;
}

export function updateSavedPlace(
  id: string,
  draft: PlaceDraft,
): SavedPlace {
  const existing = places.find((place) => place.id === id);

  if (!existing) {
    throw new Error("수정할 관심 장소를 찾을 수 없어요.");
  }

  const validDraft = validateDraft(draft);

  const updated: SavedPlace = {
    ...existing,
    ...validDraft,
    updatedAt: new Date().toISOString(),
  };

  places = places.map((place) =>
    place.id === id ? updated : place,
  );

  notify();

  return updated;
}

export function deleteSavedPlace(id: string): void {
  if (!places.some((place) => place.id === id)) {
    throw new Error("삭제할 관심 장소를 찾을 수 없어요.");
  }

  places = places.filter((place) => place.id !== id);
  notify();
}

export function getPlaceTitle(place: PlaceDraft): string {
  if (place.name.trim()) {
    return place.name.trim();
  }

  if (place.sourceUrl) {
    try {
      const hostname = new URL(place.sourceUrl).hostname;
      return `${hostname.replace(/^www\./, "")} 저장한 링크`;
    } catch {
      return "저장한 링크";
    }
  }

  return "이름 없는 관심 장소";
}