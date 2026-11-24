import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  confirmSchedule,
  resetSchedule,
  saveDay,
  useSchedule,
} from "@/stores/availability-store";
import {
  candidateKey,
  candidates,
  clock,
  dateKey,
  type Candidate,
} from "@/utils/availability";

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

const TABS = [
  ["input", "내 가능 날짜"],
  ["result", "시간대 후보"],
] as const;

type TimeRange = {
  start: number;
  end: number;
};

type TimeEditor = {
  date: string;
  index: number | null;
  start: number;
  end: number;

  // 하루 종일에서 세부 시간으로 바꿀 때 기존 구간을 교체합니다.
  replaceAll: boolean;
};

type ActionButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
};

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];

  return `${month}월 ${day}일 (${weekday})`;
}

function isAllDay(ranges: TimeRange[]): boolean {
  return (
    ranges.length === 1 &&
    ranges[0].start === 0 &&
    ranges[0].end === 1440
  );
}

function formatTimeRange(range: TimeRange): string {
  if (range.start === 0 && range.end === 1440) {
    return "하루 종일";
  }

  return `${clock(range.start)} ~ ${clock(range.end)}`;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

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
    (Array.isArray(params.title) ? params.title[0] : params.title) ||
    "약속";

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
  const schedule = useSchedule(meetingId);

  const [actorId, setActorId] = useState("p1");
  const [tab, setTab] = useState<"input" | "result">("input");

  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  // 처음 열었을 때는 오늘 날짜의 내용만 보여줍니다.
  // 실제 등록은 사용자가 날짜 또는 등록 버튼을 눌렀을 때 합니다.
  const [activeDate, setActiveDate] = useState(() =>
    dateKey(new Date()),
  );

  const [editor, setEditor] = useState<TimeEditor | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Candidate | null>(
    null,
  );

  const [resetOpen, setResetOpen] = useState(false);
  const [onlyAll, setOnlyAll] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [error, setError] = useState("");

  const today = dateKey(new Date());
  const myDays = schedule.answers[actorId] ?? {};
  const ranges = myDays[activeDate] ?? [];

  const allDay = isAllDay(ranges);
  const registered = ranges.length > 0;
  const locked = schedule.confirmed !== null;
  const isOwner = actorId === schedule.ownerId;
  const canEditDate = !locked && activeDate >= today;

  const rankedCandidates = candidates(schedule).filter(
    (candidate) => candidate.date >= today,
  );

  const visibleCandidates = onlyAll
    ? rankedCandidates.filter(
        (candidate) =>
          candidate.memberIds.length === schedule.members.length,
      )
    : rankedCandidates;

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

  function hasAnswer(memberId: string): boolean {
    return Object.entries(schedule.answers[memberId] ?? {}).some(
      ([date, timeRanges]) =>
        date >= today && timeRanges.length > 0,
    );
  }

  const answeredCount = schedule.members.filter((member) =>
    hasAnswer(member.id),
  ).length;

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

  // 해당 날짜의 시간 전체를 저장합니다.
  function saveRanges(
    date: string,
    nextRanges: TimeRange[],
    message: string,
  ): boolean {
    if (locked) {
      setError("확정된 일정은 수정할 수 없어요.");
      return false;
    }

    if (date < dateKey(new Date())) {
      setError("지난 날짜에는 시간을 등록하거나 변경할 수 없어요.");
      return false;
    }

    try {
      saveDay(meetingId, actorId, date, nextRanges);
      setSelectedKey(null);
      setSaveMessage(message);
      setError("");
      return true;
    } catch (caught: unknown) {
      setSaveMessage("");
      setError(errorMessage(caught, "변경 내용을 저장하지 못했어요."));
      return false;
    }
  }

  // 처음 누르는 날짜는 하루 종일 가능으로 자동 등록합니다.
  // 이미 등록된 날짜는 기존 시간을 그대로 보여줍니다.
  function selectDate(date: string) {
    setActiveDate(date);
    setSaveMessage("");
    setError("");

    if (locked || date < dateKey(new Date())) return;
    if ((myDays[date] ?? []).length > 0) return;

    saveRanges(
      date,
      [{ start: 0, end: 1440 }],
      `${formatDate(date)} · 하루 종일 가능으로 등록했어요.`,
    );
  }

  // 기존 세부 시간도 하루 종일로 교체합니다.
  function setWholeDay() {
    saveRanges(
      activeDate,
      [{ start: 0, end: 1440 }],
      "하루 종일 가능으로 변경했어요.",
    );
  }

  function removeDate() {
    saveRanges(
      activeDate,
      [],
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
      // 하루 종일에 세부 시간을 더하면 합쳐져 버리므로 교체합니다.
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
    // 취소하면 기존 하루 종일 또는 세부 시간은 유지됩니다.
    setEditor(null);
    setError("");
  }

  function applyTime() {
    if (!editor || locked) return;

    if (editor.start >= editor.end) {
      setError("종료 시간을 시작 시간보다 늦게 선택해 주세요.");
      return;
    }

    const timeRange: TimeRange = {
      start: editor.start,
      end: editor.end,
    };

    let nextRanges: TimeRange[];

    if (editor.replaceAll) {
      nextRanges = [timeRange];
    } else {
      nextRanges = [...(myDays[editor.date] ?? [])];

      if (editor.index === null) {
        nextRanges.push(timeRange);
      } else {
        nextRanges[editor.index] = timeRange;
      }
    }

    const success = saveRanges(
      editor.date,
      nextRanges,
      "가능한 시간을 저장했어요.",
    );

    if (success) setEditor(null);
  }

  function removeTime(index: number) {
    const nextRanges = ranges.filter(
      (_, rangeIndex) => rangeIndex !== index,
    );

    saveRanges(
      activeDate,
      nextRanges,
      nextRanges.length > 0
        ? "시간 구간을 삭제했어요."
        : "마지막 시간 구간을 삭제하여 날짜 등록도 취소했어요.",
    );
  }

  function closeConfirmation() {
    setConfirmation(null);
    setResetOpen(false);
  }

  function handleConfirmation() {
    try {
      if (resetOpen) {
        resetSchedule(meetingId);
        setSaveMessage("");
        setTab("input");
        setOnlyAll(false);
      } else if (confirmation) {
        if (confirmation.date < dateKey(new Date())) {
          throw new Error("지난 날짜는 확정할 수 없어요.");
        }

        confirmSchedule(meetingId, actorId, confirmation);
      }

      setSelectedKey(null);
      setError("");
    } catch (caught: unknown) {
      setError(errorMessage(caught, "요청을 처리하지 못했어요."));
    }

    closeConfirmation();
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
        </View>

        <Text style={styles.subtitle}>{title}</Text>

        {/* 테스트용 참여자 전환 */}
        <View style={styles.testBox}>
          <Text style={styles.smallTitle}>
            UI 테스트 · 가상 참여자 3명
          </Text>

          <Text style={styles.description}>
            실제 계정과 연결되지 않은 테스트입니다. 참여자를 바꾸어
            입력해 보세요. 새로고침하면 입력과 확정이 초기화돼요.
          </Text>

          <View style={styles.chipRow}>
            {schedule.members.map((member) => {
              const selected = member.id === actorId;

              return (
                <Pressable
                  key={member.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setActorId(member.id);
                    setSaveMessage("");
                    setSelectedKey(null);
                    setError("");
                  }}
                  style={[
                    styles.chip,
                    selected && styles.selectedChip,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.whiteText,
                    ]}
                  >
                    {member.name}
                    {member.id === schedule.ownerId ? " · 관리자" : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 탭 */}
        <View style={styles.tabs}>
          {TABS.map(([value, label]) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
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

        {/* 확정 결과 */}
        {schedule.confirmed && (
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
              {formatDate(schedule.confirmed.date)}
            </Text>

            <Text style={styles.resultTitle}>
              {formatTimeRange(schedule.confirmed)}
            </Text>

            <Text style={styles.description}>
              {schedule.confirmed.memberIds.length}/
              {schedule.members.length}명 참여 가능
            </Text>

            <Text style={styles.description}>
              확정 후에는 날짜와 시간 입력을 변경할 수 없어요.
            </Text>
          </View>
        )}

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
                  {month.getFullYear()}년 {month.getMonth() + 1}월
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
                  <View key={weekday} style={styles.calendarCell}>
                    <Text style={styles.weekdayText}>{weekday}</Text>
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
                    const dayRegistered = dayRanges.length > 0;
                    const dayAllDay = isAllDay(dayRanges);
                    const selected = activeDate === date;

                    return (
                      <View key={date} style={styles.calendarCell}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${formatDate(date)}, ${
                            dayRegistered
                              ? dayAllDay
                                ? "하루 종일 가능"
                                : "세부 시간 등록됨"
                              : "미등록"
                          }`}
                          accessibilityState={{
                            selected,
                            disabled: past,
                          }}
                          disabled={past}
                          onPress={() => selectDate(date)}
                          style={[
                            styles.dayButton,
                            dayRegistered && styles.registeredDay,
                            selected && styles.selectedDay,
                            past && styles.dimmed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              dayRegistered && styles.whiteText,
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
                초록색: 등록된 날짜 · 테두리: 현재 확인 중인 날짜
              </Text>
              <Text style={styles.description}>
                등록된 날짜를 다시 누르면 입력 내용을 확인할 수 있어요.
              </Text>
            </View>

            <Text style={styles.dateLabel}>
              {formatDate(activeDate)}
            </Text>

            <Text style={styles.sectionTitle}>참여 가능한 시간</Text>

            {/* 선택한 날짜의 상태 */}
            {!registered ? (
              <View style={styles.card}>
                <Text style={styles.smallTitle}>
                  아직 등록하지 않은 날짜예요.
                </Text>

                <Text style={styles.description}>
                  달력에서 날짜를 누르거나 아래 버튼으로 등록해 주세요.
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
                    accessibilityState={{ disabled: !canEditDate }}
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
                      accessibilityLabel="시간 구간 수정"
                      accessibilityState={{ disabled: !canEditDate }}
                      disabled={!canEditDate}
                      style={styles.timeBody}
                      onPress={() => openEditTime(index)}
                    >
                      <Text style={styles.description}>
                        {locked ? "등록된 시간" : "눌러서 시간 변경"}
                      </Text>
                      <Text style={styles.smallTitle}>
                        {formatTimeRange(range)}
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="시간 구간 삭제"
                      accessibilityState={{ disabled: !canEditDate }}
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

            {registered && !locked && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canEditDate }}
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

            {/* 등록 내용 요약 */}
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
                    <View key={date} style={styles.summaryItem}>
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
                변경 내용은 즉시 임시 저장돼요.
                겹치거나 이어지는 세부 시간은 하나로 합쳐져요.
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
            {/* 입력 현황 */}
            <View style={styles.card}>
              <Text style={styles.smallTitle}>
                입력 현황 · {answeredCount}/{schedule.members.length}명
              </Text>

              {schedule.members.map((member) => (
                <View key={member.id} style={styles.memberRow}>
                  <Text style={styles.memberName}>{member.name}</Text>
                  <Text
                    style={[
                      styles.description,
                      hasAnswer(member.id) && styles.activeText,
                    ]}
                  >
                    {hasAnswer(member.id) ? "입력 완료" : "미입력"}
                  </Text>
                </View>
              ))}

              <Text style={styles.hint}>
                하루 종일 가능은 해당 날짜의 모든 시간에 참여 가능한
                것으로 계산해요. 미입력자도 전체 인원에는 포함돼요.
              </Text>
            </View>

            <View style={styles.between}>
              <Text style={styles.sectionTitle}>
                선택할 시간대 후보
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: onlyAll }}
                style={styles.addButton}
                onPress={() => {
                  setOnlyAll((value) => !value);
                  setSelectedKey(null);
                }}
              >
                <Text style={styles.activeText}>
                  {onlyAll ? "전체 후보 보기" : "모두 가능한 시간만"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.description}>
              가능한 인원이 많은 순으로 표시해요.
              인원이 같으면 날짜·시간순으로 표시해요.
            </Text>

            <Text style={styles.hint}>
              오늘 날짜의 이미 지난 시간은 자동으로 제외하지 않아요.
              확정 전에 시간을 확인해 주세요.
            </Text>

            {visibleCandidates.length === 0 && (
              <View style={styles.card}>
                <Text style={styles.description}>
                  {onlyAll
                    ? "모두 가능한 시간이 아직 없어요. 전체 후보를 확인하거나 입력을 조율해 주세요."
                    : "등록된 후보가 없어요. 가능한 날짜를 먼저 선택해 주세요."}
                </Text>
              </View>
            )}

            {visibleCandidates.map((candidate) => {
              const key = candidateKey(candidate);
              const selected = selectedKey === key;
              const count = candidate.memberIds.length;
              const allAvailable = count === schedule.members.length;

              const memberNames = schedule.members
                .filter((member) =>
                  candidate.memberIds.includes(member.id),
                )
                .map((member) => member.name)
                .join(", ");

              const percentage =
                schedule.members.length === 0
                  ? 0
                  : (count / schedule.members.length) * 100;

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
                        : `${count}/${schedule.members.length}명 가능`}
                    </Text>
                  </View>

                  <Text style={styles.resultTitle}>
                    {formatTimeRange(candidate)}
                  </Text>

                  <Text style={styles.description}>
                    참여 가능: {memberNames}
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
                      후보를 확인한 뒤 관리자가 최종 날짜·시간을 확정해요.
                    </Text>
                  </View>
                )}

                {isOwner && (
                  <ActionButton
                    disabled={!chosenCandidate}
                    title={
                      chosenCandidate
                        ? `${formatDate(chosenCandidate.date)} ${formatTimeRange(
                            chosenCandidate,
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

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError("");
            setResetOpen(true);
          }}
          style={styles.resetButton}
        >
          <Text style={styles.description}>
            이 모임 테스트 데이터 초기화
          </Text>
        </Pressable>
      </ScrollView>

      {/* 세부 시간 입력 */}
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
              <Text style={styles.sectionTitle}>세부 시간 설정</Text>
              <Text style={styles.description}>
                {editor ? formatDate(editor.date) : ""} · 30분 단위
              </Text>

              {editor?.replaceAll && (
                <Text style={styles.hint}>
                  적용하면 ‘하루 종일 가능’ 대신 선택한 시간만 등록돼요.
                  취소하면 하루 종일 가능 상태가 유지돼요.
                </Text>
              )}

              <Text style={styles.hint}>
                자정을 넘는 시간은 날짜를 나눠 입력해 주세요.
                종료 24:00은 선택한 날짜의 끝이에요.
              </Text>

              <View style={styles.pickerColumns}>
                {(["start", "end"] as const).map((field) => (
                  <View key={field} style={styles.pickerColumn}>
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
                      {Array.from({ length: 48 }, (_, index) => {
                        const minute =
                          (index + (field === "end" ? 1 : 0)) * 30;

                        const selected = editor?.[field] === minute;

                        return (
                          <Pressable
                            key={minute}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() =>
                              setEditor((current) =>
                                current
                                  ? { ...current, [field]: minute }
                                  : null,
                              )
                            }
                            style={[
                              styles.timeOption,
                              selected && styles.selectedChip,
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                selected && styles.whiteText,
                              ]}
                            >
                              {clock(minute)}
                            </Text>
                          </Pressable>
                        );
                      })}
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

              {editor && editor.start >= editor.end && (
                <Text style={styles.errorText}>
                  종료 시간을 시작 시간보다 늦게 선택해 주세요.
                </Text>
              )}

              <ActionButton
                title="시간 적용 · 자동 저장"
                onPress={applyTime}
                disabled={!editor || editor.start >= editor.end || locked}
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

      {/* 확정 / 초기화 확인 */}
      <Modal
        visible={confirmation !== null || resetOpen}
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
                {resetOpen
                  ? "테스트 데이터를 초기화할까요?"
                  : "이 일정으로 확정할까요?"}
              </Text>

              {resetOpen ? (
                <Text style={styles.description}>
                  이 모임의 가상 참여자들이 입력한 날짜·시간과
                  확정 결과를 모두 지워요.
                </Text>
              ) : confirmation ? (
                <>
                  <Text style={styles.resultTitle}>
                    {formatDate(confirmation.date)}
                  </Text>

                  <Text style={styles.resultTitle}>
                    {formatTimeRange(confirmation)}
                  </Text>

                  <Text style={styles.description}>
                    {confirmation.memberIds.length}/
                    {schedule.members.length}명 참여 가능
                  </Text>

                  {confirmation.memberIds.length <
                    schedule.members.length && (
                    <Text style={styles.errorText}>
                      미입력자 또는 해당 시간에 참여할 수 없는 사람이
                      있어요. 이 일정으로 확정할지 확인해 주세요.
                    </Text>
                  )}

                  <Text style={styles.hint}>
                    확정 후에는 날짜와 시간 입력이 잠겨요.
                  </Text>
                </>
              ) : null}

              <ActionButton
                title={resetOpen ? "초기화하기" : "확정하기"}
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
  testBox: {
    padding: 14,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: "#FFF5DC",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.primary,
  },
  selectedChip: {
    backgroundColor: COLORS.green,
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
  resetButton: {
    padding: 16,
    alignItems: "center",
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
});