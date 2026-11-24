export type TimeRange = {
  start: number;
  end: number;
};

export type Availability = Record<string, TimeRange[]>;

export type Candidate = TimeRange & {
  date: string;
  memberIds: string[];
};

export type Schedule = {
  members: {
    id: string;
    name: string;
  }[];
  ownerId: string;
  answers: Record<string, Availability>;
  confirmed: Candidate | null;
};

// 분 단위 값을 HH:mm으로 변환합니다.
// 예: 720 → 12:00, 1440 → 24:00
export function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return (
    `${String(hours).padStart(2, "0")}:` +
    String(remainingMinutes).padStart(2, "0")
  );
}

// UTC 변환 없이 기기의 날짜를 사용합니다.
export function dateKey(date: Date): string {
  return (
    `${date.getFullYear()}-` +
    `${String(date.getMonth() + 1).padStart(2, "0")}-` +
    String(date.getDate()).padStart(2, "0")
  );
}

// 한 사람의 시간이 겹치거나 이어지면 하나로 합칩니다.
// 예: 12:00~15:00 + 14:00~18:00 → 12:00~18:00
export function normalize(ranges: TimeRange[]): TimeRange[] {
  const result: TimeRange[] = [];

  const sorted = [...ranges].sort((a, b) => a.start - b.start);

  for (const range of sorted) {
    if (
      !Number.isInteger(range.start) ||
      !Number.isInteger(range.end) ||
      range.start < 0 ||
      range.end > 1440 ||
      range.start >= range.end
    ) {
      throw new Error("종료 시간은 시작 시간보다 늦어야 해요.");
    }

    const previous = result[result.length - 1];

    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      result.push({ ...range });
    }
  }

  return result;
}

// 날짜별로 실제 시간이 겹치는 참여자를 계산합니다.
// 같은 인원수라도 참여자가 달라지면 서로 다른 후보입니다.
export function candidates(schedule: Schedule): Candidate[] {
  const dates = [
    ...new Set(
      Object.values(schedule.answers).flatMap((answer) =>
        Object.keys(answer),
      ),
    ),
  ].sort();

  const result: Candidate[] = [];

  for (const date of dates) {
    const byMember = schedule.members.map((member) => ({
      id: member.id,
      ranges: normalize(schedule.answers[member.id]?.[date] ?? []),
    }));

    const boundaries = [
      ...new Set(
        byMember.flatMap((member) =>
          member.ranges.flatMap((range) => [range.start, range.end]),
        ),
      ),
    ].sort((a, b) => a - b);

    const segments: Candidate[] = [];

    for (let index = 0; index < boundaries.length - 1; index++) {
      const start = boundaries[index];
      const end = boundaries[index + 1];

      const memberIds = byMember
        .filter((member) =>
          member.ranges.some(
            (range) => range.start <= start && range.end >= end,
          ),
        )
        .map((member) => member.id)
        .sort();

      if (memberIds.length === 0) {
        continue;
      }

      const previous = segments[segments.length - 1];

      if (
        previous &&
        previous.end === start &&
        previous.memberIds.join(",") === memberIds.join(",")
      ) {
        previous.end = end;
      } else {
        segments.push({
          date,
          start,
          end,
          memberIds,
        });
      }
    }

    result.push(...segments);
  }

  // 참여 가능한 인원이 많은 순서.
  // 같은 인원이면 빠른 날짜와 시간순으로 정렬합니다.
  return result.sort(
    (a, b) =>
      b.memberIds.length - a.memberIds.length ||
      a.date.localeCompare(b.date) ||
      a.start - b.start,
  );
}

export function candidateKey(candidate: Candidate): string {
  return (
    `${candidate.date}/${candidate.start}/${candidate.end}/` +
    candidate.memberIds.join(",")
  );
}   