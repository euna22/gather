
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  confirmScheduleApi,
  getAvailabilityApi,
  getConfirmedScheduleApi,
  updateAvailabilityApi,
  convertToAvailabilityRequest,
  type ConfirmedSchedule,
  type ScheduleParticipant,
  type TimeRange,
} from "@/api/meeting-availability";

const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  green: "#477D68",
  mint: "#E6F3ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondaryText: "#68756F",
  error: "#A43737",
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

type Candidate = {
  date: string;
  start: number;
  end: number;
  memberIds: number[];
};

type TimeEditor = {
  date: string;
  index: number | null;
  start: number;
  end: number;
  replaceAll: boolean;
};

type AvailabilityData = {
  participants: ScheduleParticipant[];

  myAvailabilities?: {
    date: string;
    timeRanges: {
      startMinute: number;
      endMinute: number;
    }[];
  }[];

  currentUserIsOwner?: boolean;
};

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function clock(minute: number): string {
  if (minute === 1440) return "24:00";

  const hour = Math.floor(minute / 60);
  const min = minute % 60;

  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);

  const weekday = WEEKDAYS[
    new Date(year, month - 1, day).getDay()
  ];

  return `${month}월 ${day}일 (${weekday})`;
}

function formatTimeRange(range: TimeRange): string {
  if (range.start === 0 && range.end === 1440) {
    return "하루 종일";
  }

  return `${clock(range.start)} ~ ${clock(range.end)}`;
}

function isAllDay(ranges: TimeRange[]): boolean {
  return (
    ranges.length === 1 &&
    ranges[0].start === 0 &&
    ranges[0].end === 1440
  );
}

function errorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback;
}

function convertMyAvailabilities(
  availabilities: AvailabilityData["myAvailabilities"],
): Record<string, TimeRange[]> {
  const result: Record<string, TimeRange[]> = {};

  if (!availabilities) return result;

  for (const availability of availabilities) {
    result[availability.date] = (
      availability.timeRanges ?? []
    ).map((range) => ({
      start: range.startMinute,
      end: range.endMinute,
    }));
  }

  return result;
}

function makeCandidates(
  participants: ScheduleParticipant[],
): Candidate[] {
  const allDates = new Set<string>();

  participants.forEach((participant) => {
    participant.availabilities?.forEach((availability) => {
      allDates.add(availability.date);
    });
  });

  const today = dateKey(new Date());
  const result: Candidate[] = [];

  for (const date of [...allDates].sort()) {
    if (date < today) continue;

    let current: Candidate | null = null;

    for (let minute = 0; minute < 1440; minute += 30) {
      const availableIds = participants
        .filter((participant) => {
          const ranges =
            participant.availabilities?.find(
              (availability) => availability.date === date,
            )?.timeRanges ?? [];

          return ranges.some(
            (range) =>
              range.startMinute <= minute &&
              range.endMinute >= minute + 30,
          );
        })
        .map((participant) => participant.memberId)
        .sort((a, b) => a - b);

      if (availableIds.length === 0) {
        if (current) {
          result.push(current);
          current = null;
        }

        continue;
      }

      const sameMembers =
        current !== null &&
        current.memberIds.length === availableIds.length &&
        current.memberIds.every(
          (id, index) => id === availableIds[index],
        );

      if (sameMembers && current!.end === minute) {
        current!.end += 30;
      } else {
        if (current) result.push(current);

        current = {
          date,
          start: minute,
          end: minute + 30,
          memberIds: availableIds,
        };
      }
    }

    if (current) result.push(current);
  }

  return result.sort((a, b) => {
    if (a.memberIds.length !== b.memberIds.length) {
      return b.memberIds.length - a.memberIds.length;
    }

    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }

    return a.start - b.start;
  });
}

function candidateKey(candidate: Candidate): string {
  return `${candidate.date}-${candidate.start}-${candidate.end}`;
}

type ActionButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
};

function ActionButton({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: ActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && styles.secondaryButtonText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export default function MeetingTimeScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
    title?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const title =
    (Array.isArray(params.title)
      ? params.title[0]
      : params.title) || "약속";

  if (!meetingId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>모임 정보가 없어요.</Text>

          <ActionButton
            title="홈으로 돌아가기"
            onPress={() => router.replace("/home")}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TimeContent
      key={meetingId}
      meetingId={meetingId}
      title={title}
    />
  );
}

function TimeContent({
  meetingId,
  title,
}: {
  meetingId: string;
  title: string;
}) {
  const router = useRouter();
  const [participants, setParticipants] = useState<ScheduleParticipant[]>([]);
  const [myDays, setMyDays] = useState<Record<string, TimeRange[]>>({});
  const [currentUserIsOwner, setCurrentUserIsOwner] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"input" | "result">("input");
  const [month, setMonth] = useState(() => {
    const today = new Date();

    return new Date(
      today.getFullYear(),
      today.getMonth(),
      1,
    );
  });

  const [activeDate, setActiveDate] = useState(() => dateKey(new Date()));
  const [editor, setEditor] = useState<TimeEditor | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Candidate | null>(null);
  const [onlyAll, setOnlyAll] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [error, setError] = useState("");
  const today = dateKey(new Date());
  const ranges = myDays[activeDate] ?? [];
  const allDay = isAllDay(ranges);
  const registered = ranges.length > 0;
  const locked = confirmed !== null;
  const isOwner = currentUserIsOwner;

  const canEditDate =
    !locked &&
    !saving &&
    activeDate >= today;

  const allCandidates = useMemo(
    () => makeCandidates(participants),
    [participants],
  );

  const visibleCandidates = onlyAll
    ? allCandidates.filter(
        (candidate) =>
          candidate.memberIds.length === participants.length,
      )
    : allCandidates;

  const chosenCandidate = visibleCandidates.find(
    (candidate) => candidateKey(candidate) === selectedKey,
  );

  const firstWeekday = month.getDay();

  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();

  const calendarCellCount =
    Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const answeredCount = participants.filter(
    (participant) =>
      participant.availabilities?.some(
        (availability) =>
          availability.date >= today &&
          availability.timeRanges.length > 0,
      ),
  ).length;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [availabilityResponse, confirmedData] =
        await Promise.all([
          getAvailabilityApi(meetingId),
          getConfirmedScheduleApi(meetingId),
        ]);

      const availabilityData =
        availabilityResponse as unknown as AvailabilityData;

      setParticipants(
        availabilityData.participants ?? [],
      );

      setMyDays(
        convertMyAvailabilities(
          availabilityData.myAvailabilities,
        ),
      );

      setCurrentUserIsOwner(
        availabilityData.currentUserIsOwner ?? false,
      );

      setConfirmed(confirmedData);
      setSelectedKey(null);
    } catch (caught: unknown) {
      setError(
        errorMessage(
          caught,
          "일정 정보를 불러오지 못했어요.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: "/meetingmanage",
        params: { meetingId },
      });
    }
  }

  async function saveMyDays(
    updatedDays: Record<string, TimeRange[]>,
    message: string,
  ): Promise<boolean> {
    if (locked) {
      setError("확정된 일정은 수정할 수 없어요.");
      return false;
    }

    setSaving(true);
    setError("");
    setSaveMessage("");

    try {
      const request =
        convertToAvailabilityRequest(updatedDays);

      await updateAvailabilityApi(meetingId, request);

      setMyDays(updatedDays);
      setSaveMessage(message);
      setSelectedKey(null);

      const availabilityResponse =
        await getAvailabilityApi(meetingId);

      const availabilityData =
        availabilityResponse as unknown as AvailabilityData;

      setParticipants(
        availabilityData.participants ?? [],
      );

      if (availabilityData.myAvailabilities) {
        setMyDays(
          convertMyAvailabilities(
            availabilityData.myAvailabilities,
          ),
        );
      }

      if (
        availabilityData.currentUserIsOwner !== undefined
      ) {
        setCurrentUserIsOwner(
          availabilityData.currentUserIsOwner,
        );
      }

      return true;
    } catch (caught: unknown) {
      setError(
        errorMessage(
          caught,
          "가능한 시간을 저장하지 못했어요.",
        ),
      );

      return false;
    } finally {
      setSaving(false);
    }
  }

  async function selectDate(date: string) {
    setActiveDate(date);
    setSaveMessage("");
    setError("");

    if (locked || date < today) return;

    if ((myDays[date] ?? []).length > 0) return;

    await saveMyDays(
      {
        ...myDays,
        [date]: [{ start: 0, end: 1440 }],
      },
      `${formatDate(date)} · 하루 종일 가능으로 등록했어요.`,
    );
  }

  async function setWholeDay() {
    await saveMyDays(
      {
        ...myDays,
        [activeDate]: [{ start: 0, end: 1440 }],
      },
      "하루 종일 가능으로 변경했어요.",
    );
  }

  async function removeDate() {
    const updatedDays = { ...myDays };
    delete updatedDays[activeDate];

    await saveMyDays(
      updatedDays,
      "이 날짜의 등록을 취소했어요.",
    );
  }

  function openAddTime() {
    if (!canEditDate) return;

    setError("");

    setEditor({
      date: activeDate,
      index: null,
      start: 12 * 60,
      end: 18 * 60,
      replaceAll: allDay,
    });
  }

  function openEditTime(index: number) {
    if (!canEditDate) return;

    const range = ranges[index];
    if (!range) return;

    setError("");

    setEditor({
      date: activeDate,
      index,
      start: range.start,
      end: range.end,
      replaceAll: false,
    });
  }

  function closeEditor() {
    setEditor(null);
    setError("");
  }

  async function applyTime() {
    if (!editor || locked || saving) return;

    if (editor.start >= editor.end) {
      setError(
        "종료 시간을 시작 시간보다 늦게 선택해 주세요.",
      );
      return;
    }

    const newRange: TimeRange = {
      start: editor.start,
      end: editor.end,
    };

    let nextRanges: TimeRange[];

    if (editor.replaceAll) {
      nextRanges = [newRange];
    } else {
      nextRanges = [...(myDays[editor.date] ?? [])];

      if (editor.index === null) {
        nextRanges.push(newRange);
      } else {
        nextRanges[editor.index] = newRange;
      }
    }

    const updatedDays = {
      ...myDays,
      [editor.date]: nextRanges,
    };

    const success = await saveMyDays(
      updatedDays,
      "가능한 시간을 저장했어요.",
    );

    if (success) {
      setEditor(null);
    }
  }

  async function removeTime(index: number) {
    const nextRanges = ranges.filter(
      (_, rangeIndex) => rangeIndex !== index,
    );

    const updatedDays = { ...myDays };

    if (nextRanges.length === 0) {
      delete updatedDays[activeDate];
    } else {
      updatedDays[activeDate] = nextRanges;
    }

    await saveMyDays(
      updatedDays,
      nextRanges.length > 0
        ? "시간 구간을 삭제했어요."
        : "마지막 시간 구간을 삭제했어요.",
    );
  }

  function closeConfirmation() {
    setConfirmation(null);
  }

  /**
   * 최종 일정 확정
   *
   * userId 전달하지 않습니다.
   * 백엔드 JWT + 모임장 권한으로 검증합니다.
   */
  async function handleConfirmation() {
    if (!confirmation || !isOwner) {
      closeConfirmation();
      setError("모임장만 일정을 확정할 수 있어요.");
      return;
    }

    if (confirmation.date < today) {
      setError("지난 날짜는 확정할 수 없어요.");
      closeConfirmation();
      return;
    }

    setSaving(true);
    setError("");

    try {
      const result = await confirmScheduleApi(
        meetingId,
        {
          date: confirmation.date,
          startMinute: confirmation.start,
          endMinute: confirmation.end,
        },
      );

      setConfirmed(result);
      setSelectedKey(null);
      setTab("result");
    } catch (caught: unknown) {
      setError(
        errorMessage(
          caught,
          "일정을 확정하지 못했어요.",
        ),
      );
    } finally {
      setSaving(false);
      closeConfirmation();
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={COLORS.green}
          />

          <Text style={styles.description}>
            참여자 일정과 확정 일정을 불러오는 중...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 헤더 */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 관리로 돌아가기"
            onPress={goBack}
            style={styles.iconButton}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <Text style={styles.title}>날짜·시간 조율</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 새로고침"
            onPress={loadData}
            style={styles.iconButton}
          >
            <Ionicons
              name="refresh-outline"
              size={22}
              color={COLORS.primary}
            />
          </Pressable>
        </View>

        <Text style={styles.subtitle}>{title}</Text>

        {/* 참여자 목록 */}
        <View style={styles.memberCard}>
          <Text style={styles.smallTitle}>모임 참여자</Text>

          {participants.map((participant) => (
            <View
              key={participant.memberId}
              style={styles.memberRow}
            >
              <Text style={styles.memberName}>
                {participant.name}
                {participant.isOwner ? " · 모임장" : ""}
              </Text>

              <Text
                style={[
                  styles.description,
                  participant.availabilities?.some(
                    (availability) =>
                      availability.date >= today &&
                      availability.timeRanges.length > 0,
                  ) && styles.activeText,
                ]}
              >
                {participant.availabilities?.some(
                  (availability) =>
                    availability.date >= today &&
                    availability.timeRanges.length > 0,
                )
                  ? "입력 완료"
                  : "미입력"}
              </Text>
            </View>
          ))}

          {participants.length === 0 && (
            <Text style={styles.description}>
              모임 참여자가 없거나 조회되지 않았습니다.
            </Text>
          )}
        </View>

        {/* 탭 */}
        <View style={styles.tabs}>
          {(
            [
              ["input", "내 가능 날짜"],
              ["result", "시간대 후보"],
            ] as const
          ).map(([value, label]) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{
                selected: tab === value,
              }}
              onPress={() => {
                setTab(value);
                setError("");
              }}
              style={[
                styles.tab,
                tab === value && styles.activeTab,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === value && styles.activeText,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {!!error && !editor && (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
        )}

        {saving && (
          <View style={styles.savingRow}>
            <ActivityIndicator
              size="small"
              color={COLORS.green}
            />
            <Text style={styles.description}>저장 중...</Text>
          </View>
        )}

        {/* 확정 일정 */}
        {confirmed && (
          <View style={styles.confirmedCard}>
            <View style={styles.between}>
              <Text style={styles.smallTitle}>
                확정된 날짜·시간
              </Text>

              <Ionicons
                name="checkmark-circle"
                size={26}
                color={COLORS.green}
              />
            </View>

            <Text style={styles.resultTitle}>
              {formatDate(confirmed.date)}
            </Text>

            <Text style={styles.resultTitle}>
              {clock(confirmed.startMinute)} ~{" "}
              {clock(confirmed.endMinute)}
            </Text>

            <Text style={styles.description}>
              이 모임은 일정이 확정되어 있어요.
            </Text>
          </View>
        )}

        {/* 내 가능 날짜 */}
        {tab === "input" ? (
          <>
            <View style={styles.noticeCard}>
              <Ionicons
                name="information-circle-outline"
                size={23}
                color={COLORS.green}
              />

              <Text style={styles.noticeText}>
                가능한 날짜를 누르면 하루 종일 가능으로 등록돼요.
                시간이 제한되어 있다면 세부 시간을 설정해 주세요.
              </Text>
            </View>

            {/* 달력 */}
            <View style={styles.card}>
              <View style={styles.between}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="이전 달"
                  style={styles.iconButton}
                  onPress={() =>
                    setMonth(
                      new Date(
                        month.getFullYear(),
                        month.getMonth() - 1,
                        1,
                      ),
                    )
                  }
                >
                  <Ionicons
                    name="chevron-back"
                    size={20}
                    color={COLORS.primary}
                  />
                </Pressable>

                <Text style={styles.smallTitle}>
                  {month.getFullYear()}년{" "}
                  {month.getMonth() + 1}월
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="다음 달"
                  style={styles.iconButton}
                  onPress={() =>
                    setMonth(
                      new Date(
                        month.getFullYear(),
                        month.getMonth() + 1,
                        1,
                      ),
                    )
                  }
                >
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={COLORS.primary}
                  />
                </Pressable>
              </View>

              <View style={styles.calendar}>
                {WEEKDAYS.map((weekday) => (
                  <View
                    key={weekday}
                    style={styles.calendarCell}
                  >
                    <Text style={styles.weekdayText}>
                      {weekday}
                    </Text>
                  </View>
                ))}

                {Array.from(
                  { length: calendarCellCount },
                  (_, index) => {
                    const day = index - firstWeekday + 1;

                    if (day < 1 || day > daysInMonth) {
                      return (
                        <View
                          key={`empty-${index}`}
                          style={styles.calendarCell}
                        />
                      );
                    }

                    const date = dateKey(
                      new Date(
                        month.getFullYear(),
                        month.getMonth(),
                        day,
                      ),
                    );

                    const past = date < today;
                    const dayRanges = myDays[date] ?? [];
                    const dayRegistered =
                      dayRanges.length > 0;
                    const selected = activeDate === date;

                    return (
                      <View
                        key={date}
                        style={styles.calendarCell}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${formatDate(date)}, ${
                            dayRegistered ? "등록됨" : "미등록"
                          }`}
                          accessibilityState={{
                            selected,
                            disabled: past || locked,
                          }}
                          disabled={
                            past || locked || saving
                          }
                          onPress={() => selectDate(date)}
                          style={[
                            styles.dayButton,
                            dayRegistered &&
                              styles.registeredDay,
                            selected && styles.selectedDay,
                            past && styles.dimmed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              dayRegistered &&
                                styles.whiteText,
                            ]}
                          >
                            {day}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  },
                )}
              </View>

              <Text style={styles.description}>
                초록색: 등록된 날짜 · 테두리: 선택한 날짜
              </Text>
            </View>

            <Text style={styles.dateLabel}>
              {formatDate(activeDate)}
            </Text>

            <Text style={styles.sectionTitle}>
              참여 가능한 시간
            </Text>

            {/* 날짜 미등록 */}
            {!registered ? (
              <View style={styles.card}>
                <Text style={styles.smallTitle}>
                  아직 등록하지 않은 날짜예요.
                </Text>

                <Text style={styles.description}>
                  날짜를 누르거나 아래 버튼으로 등록해 주세요.
                </Text>

                <ActionButton
                  title="하루 종일 가능으로 등록"
                  onPress={setWholeDay}
                  disabled={!canEditDate}
                />

                <ActionButton
                  title="세부 시간으로 등록"
                  secondary
                  onPress={openAddTime}
                  disabled={!canEditDate}
                />
              </View>
            ) : allDay ? (
              <View style={[styles.card, styles.allDayCard]}>
                <View style={styles.between}>
                  <View style={styles.inline}>
                    <Ionicons
                      name="sunny-outline"
                      size={24}
                      color={COLORS.green}
                    />

                    <Text style={styles.smallTitle}>
                      하루 종일 가능
                    </Text>
                  </View>

                  <Ionicons
                    name="checkmark-circle"
                    size={24}
                    color={COLORS.green}
                  />
                </View>

                <Text style={styles.description}>
                  이 날짜는 시간 제한 없이 참여할 수 있어요.
                </Text>

                <ActionButton
                  title="세부 시간 설정"
                  secondary
                  onPress={openAddTime}
                  disabled={!canEditDate}
                />
              </View>
            ) : (
              <>
                <View style={styles.between}>
                  <Text style={styles.description}>
                    등록한 시간에 참여할 수 있어요.
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    disabled={!canEditDate}
                    onPress={openAddTime}
                    style={[
                      styles.addButton,
                      !canEditDate && styles.dimmed,
                    ]}
                  >
                    <Text style={styles.activeText}>
                      ＋ 시간 구간 추가
                    </Text>
                  </Pressable>
                </View>

                {ranges.map((range, index) => (
                  <View
                    key={`${range.start}-${range.end}`}
                    style={styles.timeCard}
                  >
                    <Ionicons
                      name="time-outline"
                      size={24}
                      color={COLORS.primary}
                    />

                    <Pressable
                      accessibilityRole="button"
                      disabled={!canEditDate}
                      style={styles.timeBody}
                      onPress={() => openEditTime(index)}
                    >
                      <Text style={styles.description}>
                        눌러서 시간 변경
                      </Text>

                      <Text style={styles.smallTitle}>
                        {formatTimeRange(range)}
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      disabled={!canEditDate}
                      onPress={() => removeTime(index)}
                      style={[
                        styles.iconButton,
                        !canEditDate && styles.dimmed,
                      ]}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={24}
                        color={COLORS.secondaryText}
                      />
                    </Pressable>
                  </View>
                ))}

                <ActionButton
                  title="하루 종일 가능으로 변경"
                  secondary
                  onPress={setWholeDay}
                  disabled={!canEditDate}
                />
              </>
            )}

            {/* 날짜 취소 */}
            {registered && !locked && (
              <Pressable
                accessibilityRole="button"
                disabled={!canEditDate}
                onPress={removeDate}
                style={[
                  styles.cancelDateButton,
                  !canEditDate && styles.dimmed,
                ]}
              >
                <Text style={styles.cancelDateText}>
                  이 날짜 등록 취소
                </Text>
              </Pressable>
            )}

            {!!saveMessage && (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.dateLabel}
              >
                ✓ {saveMessage}
              </Text>
            )}

            {/* 내 일정 요약 */}
            <View style={styles.card}>
              <Text style={styles.smallTitle}>
                내가 등록한 날짜별 시간
              </Text>

              {Object.keys(myDays).length === 0 ? (
                <Text style={styles.description}>
                  아직 등록한 날짜가 없어요.
                </Text>
              ) : (
                Object.keys(myDays)
                  .sort()
                  .map((date) => (
                    <View
                      key={date}
                      style={styles.summaryItem}
                    >
                      <Text style={styles.summaryDate}>
                        {formatDate(date)}
                      </Text>

                      <Text style={styles.description}>
                        {isAllDay(myDays[date])
                          ? "하루 종일 가능"
                          : myDays[date]
                              .map(formatTimeRange)
                              .join(", ")}
                      </Text>
                    </View>
                  ))
              )}

              <Text style={styles.hint}>
                변경 내용은 서버에 즉시 저장돼요.
              </Text>
            </View>

            <ActionButton
              title="시간대 후보 확인하기"
              onPress={() => {
                setTab("result");
                setError("");
              }}
            />
          </>
        ) : (
          <>
            {/* 참여자 입력 현황 */}
            <View style={styles.card}>
              <Text style={styles.smallTitle}>
                입력 현황 · {answeredCount}/{participants.length}명
              </Text>

              {participants.map((participant) => {
                const answered =
                  participant.availabilities?.some(
                    (availability) =>
                      availability.date >= today &&
                      availability.timeRanges.length > 0,
                  );

                return (
                  <View
                    key={participant.memberId}
                    style={styles.memberRow}
                  >
                    <Text style={styles.memberName}>
                      {participant.name}
                      {participant.isOwner ? " · 모임장" : ""}
                    </Text>

                    <Text
                      style={[
                        styles.description,
                        answered && styles.activeText,
                      ]}
                    >
                      {answered ? "입력 완료" : "미입력"}
                    </Text>
                  </View>
                );
              })}

              <Text style={styles.hint}>
                하루 종일 가능은 모든 시간에 참여할 수 있는 것으로
                계산합니다. 미입력자도 전체 인원에 포함돼요.
              </Text>
            </View>

            <View style={styles.between}>
              <Text style={styles.sectionTitle}>
                선택할 시간대 후보
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setOnlyAll((value) => !value);
                  setSelectedKey(null);
                }}
                style={styles.addButton}
              >
                <Text style={styles.activeText}>
                  {onlyAll
                    ? "전체 후보 보기"
                    : "모두 가능한 시간만"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.description}>
              가능한 인원이 많은 순으로 표시해요.
            </Text>

            {visibleCandidates.length === 0 && (
              <View style={styles.card}>
                <Text style={styles.description}>
                  후보가 없어요. 참여자들이 가능한 시간을
                  등록해 주세요.
                </Text>
              </View>
            )}

            {visibleCandidates.map((candidate) => {
              const key = candidateKey(candidate);
              const selected = selectedKey === key;

              const count = candidate.memberIds.length;

              const allAvailable =
                count === participants.length;

              const memberNames = participants
                .filter((participant) =>
                  candidate.memberIds.includes(
                    participant.memberId,
                  ),
                )
                .map((participant) => participant.isOwner ? "모임장" : participant.name)
                .join(", ");

              const percentage =
                participants.length === 0
                  ? 0
                  : (count / participants.length) * 100;

              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected,
                    disabled: locked || !isOwner,
                  }}
                  disabled={locked || !isOwner}
                  onPress={() => {
                    setSelectedKey(key);
                    setError("");
                  }}
                  style={[
                    styles.card,
                    selected && styles.selectedCard,
                  ]}
                >
                  <View style={styles.between}>
                    <Text style={styles.smallTitle}>
                      {formatDate(candidate.date)}
                    </Text>

                    <Text style={styles.badge}>
                      {allAvailable
                        ? "모두 가능"
                        : `${count}/${participants.length}명 가능`}
                    </Text>
                  </View>

                  <Text style={styles.resultTitle}>
                    {clock(candidate.start)} ~{" "}
                    {clock(candidate.end)}
                  </Text>

                  <Text style={styles.description}>
                    참여 가능: {memberNames || "없음"}
                  </Text>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressBar,
                        { width: `${percentage}%` },
                      ]}
                    />
                  </View>

                  {selected && (
                    <Text style={styles.dateLabel}>
                      ✓ 선택한 후보
                    </Text>
                  )}
                </Pressable>
              );
            })}

            {!locked && (
              <>
                {!isOwner && (
                  <View style={styles.noticeCard}>
                    <Ionicons
                      name="information-circle-outline"
                      size={22}
                      color={COLORS.green}
                    />

                    <Text style={styles.noticeText}>
                      후보를 확인한 뒤 모임장이 최종 날짜·시간을
                      확정해요.
                    </Text>
                  </View>
                )}

                {isOwner && (
                  <ActionButton
                    disabled={!chosenCandidate || saving}
                    title={
                      chosenCandidate
                        ? `${formatDate(chosenCandidate.date)} ${clock(
                            chosenCandidate.start,
                          )} ~ ${clock(
                            chosenCandidate.end,
                          )} 확정`
                        : "확정할 후보를 선택하세요"
                    }
                    onPress={() => {
                      if (chosenCandidate) {
                        setConfirmation(chosenCandidate);
                      }
                    }}
                  />
                )}

                <ActionButton
                  title="내 가능 날짜 수정"
                  secondary
                  onPress={() => {
                    setTab("input");
                    setError("");
                  }}
                />
              </>
            )}
          </>
        )}

        <ActionButton
          title="일정 관리로 돌아가기"
          secondary
          onPress={goBack}
        />
      </ScrollView>

      {/* 세부 시간 입력 Modal */}
      <Modal
        visible={editor !== null}
        transparent
        animationType="fade"
        onRequestClose={closeEditor}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
            >
              <Text style={styles.sectionTitle}>
                세부 시간 설정
              </Text>

              <Text style={styles.description}>
                {editor ? formatDate(editor.date) : ""}
                {" · "}
                30분 단위
              </Text>

              {editor?.replaceAll && (
                <Text style={styles.hint}>
                  기존 하루 종일 가능 대신 선택한 시간만 등록돼요.
                </Text>
              )}

              <Text style={styles.hint}>
                자정을 넘는 시간은 날짜를 나눠 입력해 주세요.
              </Text>

              <View style={styles.pickerColumns}>
                {(["start", "end"] as const).map((field) => (
                  <View
                    key={field}
                    style={styles.pickerColumn}
                  >
                    <Text style={styles.smallTitle}>
                      {field === "start" ? "시작" : "종료"}
                      {" · "}
                      {editor ? clock(editor[field]) : ""}
                    </Text>

                    <ScrollView
                      style={styles.timeList}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator
                    >
                      {Array.from(
                        { length: 49 },
                        (_, index) => {
                          const minute = index * 30;

                          if (minute > 1440) return null;

                          const selected =
                            editor?.[field] === minute;

                          return (
                            <Pressable
                              key={minute}
                              accessibilityRole="button"
                              accessibilityState={{
                                selected,
                              }}
                              onPress={() =>
                                setEditor((current) =>
                                  current
                                    ? {
                                        ...current,
                                        [field]: minute,
                                      }
                                    : null,
                                )
                              }
                              style={[
                                styles.timeOption,
                                selected &&
                                  styles.selectedChip,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.timeOptionText,
                                  selected &&
                                    styles.whiteText,
                                ]}
                              >
                                {clock(minute)}
                              </Text>
                            </Pressable>
                          );
                        },
                      )}
                    </ScrollView>
                  </View>
                ))}
              </View>

              {!!error && (
                <Text
                  accessibilityRole="alert"
                  style={styles.errorText}
                >
                  {error}
                </Text>
              )}

              {editor &&
                editor.start >= editor.end && (
                  <Text style={styles.errorText}>
                    종료 시간을 시작 시간보다 늦게 선택해 주세요.
                  </Text>
                )}

              <ActionButton
                title={
                  saving
                    ? "저장 중..."
                    : "시간 적용 · 서버 저장"
                }
                onPress={applyTime}
                disabled={
                  !editor ||
                  editor.start >= editor.end ||
                  locked ||
                  saving
                }
              />

              <ActionButton
                title="취소"
                secondary
                onPress={closeEditor}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 일정 확정 확인 Modal */}
      <Modal
        visible={confirmation !== null}
        transparent
        animationType="fade"
        onRequestClose={closeConfirmation}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.sectionTitle}>
                이 일정으로 확정할까요?
              </Text>

              {confirmation && (
                <>
                  <Text style={styles.resultTitle}>
                    {formatDate(confirmation.date)}
                  </Text>

                  <Text style={styles.resultTitle}>
                    {clock(confirmation.start)} ~{" "}
                    {clock(confirmation.end)}
                  </Text>

                  <Text style={styles.description}>
                    {confirmation.memberIds.length}/
                    {participants.length}명 참여 가능
                  </Text>

                  {confirmation.memberIds.length <
                    participants.length && (
                    <Text style={styles.errorText}>
                      일부 참여자가 참석할 수 없거나
                      미입력 상태예요.
                    </Text>
                  )}

                  <Text style={styles.hint}>
                    확정 후에는 참여자들의 일정 입력이 잠깁니다.
                  </Text>
                </>
              )}

              <ActionButton
                title={
                  saving ? "확정 중..." : "확정하기"
                }
                disabled={saving}
                onPress={handleConfirmation}
              />

              <ActionButton
                title="취소"
                secondary
                onPress={closeConfirmation}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 36,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },
  subtitle: {
    marginTop: 10,
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.secondaryText,
  },
  iconButton: {
    width: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  smallTitle: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    color: COLORS.text,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  description: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  hint: {
    marginTop: 12,
    marginBottom: 8,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  activeText: {
    fontSize: 12,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.green,
  },
  whiteText: {
    color: COLORS.white,
  },
  errorText: {
    marginVertical: 10,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.error,
  },
  dateLabel: {
    marginVertical: 6,
    fontSize: 12,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.green,
  },
  memberCard: {
    padding: 14,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 8,
  },
  memberName: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.text,
  },
  tabs: {
    flexDirection: "row",
    padding: 4,
    marginBottom: 18,
    borderRadius: 14,
    backgroundColor: COLORS.mint,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  activeTab: {
    backgroundColor: COLORS.white,
  },
  tabText: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.secondaryText,
  },
  card: {
    padding: 16,
    marginTop: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  allDayCard: {
    backgroundColor: "#F2FAF6",
    borderColor: COLORS.green,
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  inline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dimmed: {
    opacity: 0.4,
  },
  calendar: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  calendarCell: {
    width: "14.285714%",
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: {
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondaryText,
  },
  dayButton: {
    width: "95%",
    maxWidth: 42,
    height: 40,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.text,
  },
  registeredDay: {
    backgroundColor: COLORS.green,
  },
  selectedDay: {
    borderColor: COLORS.primary,
  },
  addButton: {
    minHeight: 44,
    paddingVertical: 12,
    justifyContent: "center",
  },
  timeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    backgroundColor: COLORS.white,
  },
  timeBody: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  summaryItem: {
    marginTop: 12,
  },
  summaryDate: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.text,
  },
  button: {
    minHeight: 50,
    paddingVertical: 15,
    paddingHorizontal: 14,
    marginTop: 12,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.green,
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.white,
  },
  secondaryButton: {
    backgroundColor: COLORS.mint,
  },
  secondaryButtonText: {
    color: COLORS.primary,
  },
  cancelDateButton: {
    minHeight: 44,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelDateText: {
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.error,
  },
  confirmedCard: {
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.mint,
  },
  resultTitle: {
    marginTop: 8,
    fontSize: 17,
    lineHeight: 26,
    fontWeight: "600",
    color: COLORS.primary,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: COLORS.green,
    backgroundColor: "#F2FAF6",
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.primary,
    backgroundColor: COLORS.mint,
  },
  progressTrack: {
    height: 6,
    marginTop: 14,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: "#E5EBE8",
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
  },
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 16,
    backgroundColor: COLORS.mint,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  savingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 8,
  },
  modalOverlay: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "90%",
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: COLORS.white,
  },
  modalContent: {
    padding: 20,
  },
  pickerColumns: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  pickerColumn: {
    flex: 1,
    minWidth: 0,
  },
  timeList: {
    height: 180,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
  },
  timeOption: {
    minHeight: 44,
    padding: 12,
    margin: 3,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  timeOptionText: {
    color: COLORS.text,
  },
  selectedChip: {
    backgroundColor: COLORS.green,
  },
});