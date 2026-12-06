import { apiFetch } from "@/utils/api-client";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  confirmVotingApi,
  getVoteResultApi,
  getVoteStatusApi,
  startVotingApi,
  voteForRegionApi,
  type VoteConfirmation,
  type VoteSnapshot,
} from "@/api/region-votes";

const C = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondary: "#68756F",
  error: "#A43737",
};
const LABELS = {
  NOT_STARTED: "투표 전",
  IN_PROGRESS: "투표 진행 중",
  COMPLETED: "투표 종료",
};
type Action = "start" | "vote" | "confirm";

export default function MeetingVoteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    meetingId?: string | string[];
    title?: string | string[];
  }>();
  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;
  const title =
    (Array.isArray(params.title) ? params.title[0] : params.title)?.trim() ||
    "일정";
  const { user, loading: userLoading, error: userError } = useCurrentUser();
  const [snapshot, setSnapshot] = useState<VoteSnapshot | null>(null);
  const [confirmation, setConfirmation] = useState<VoteConfirmation | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultError, setResultError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState<"start" | "confirm" | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const generation = useRef(0);
  const lock = useRef(false);
  const focused = useRef(false);

  const accountId = userLoading || userError ? undefined : user?.userId;
  const [owner, setOwner] = useState<{
    meetingId: string;
    userId: number;
  } | null>(null);
  const isOwner = owner !== null &&
    owner.meetingId === meetingId && owner.userId === accountId;

  useFocusEffect(
    useCallback(() => {
      setOwner(null);
      setQuestion((previous) => previous === "confirm" ? null : previous);
      if (!meetingId || !accountId || !Number.isSafeInteger(accountId) || accountId <= 0) return;

      const controller = new AbortController();
      async function checkOwner(id: string, userId: number) {
        try {
          const response = await apiFetch(
            `/api/meetings/${encodeURIComponent(id)}/members`,
            { signal: controller.signal },
          );
          if (!response.ok) return;

          const members: unknown = await response.json();
          if (controller.signal.aborted || !Array.isArray(members)) return;

          const owners = members.filter((member) => member?.isOwner === true);
          if (owners.length === 1 && owners[0].userId === userId) {
            setOwner({ meetingId: id, userId });
          }
        } catch {
          // 권한 조회에 실패하면 확정 버튼을 숨기고 현황 새로고침 때 다시 확인합니다.
        }
      }

      void checkOwner(meetingId, accountId);
      return () => {
        controller.abort();
        setOwner(null);
      };
    }, [meetingId, accountId, reloadKey]),
  );

  const loadConfirmation = useCallback(
    async (targetMeetingId: string, current: number, signal?: AbortSignal) => {
      try {
        const result = await getVoteResultApi(targetMeetingId, signal);
        if (generation.current !== current || signal?.aborted) return;
        setConfirmation(result);
        setResultError(null);
      } catch (caught: unknown) {
        if (generation.current !== current || signal?.aborted) return;
        const message =
          caught instanceof Error
            ? caught.message
            : "서버와 통신하지 못했어요.";
        setResultError(
          `확정 지역 조회에 실패했어요. 현황 새로고침을 눌러 다시 확인해 주세요. ${message}`,
        );
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      const current = ++generation.current;
      const controller = new AbortController();
      focused.current = true;
      setBusy(lock.current);
      setLoading(true);
      setSnapshot(null);
      setError(null);
      setResultError(null);
      setSelectedId(null);
      setQuestion(null);
      setNotice("");
      setConfirmation(null);
      async function load() {
        try {
          if (!meetingId)
            throw new Error(
              "모임 정보가 없어요. 일정 관리에서 다시 들어와 주세요.",
            );
          const next = await getVoteStatusApi(meetingId, controller.signal);
          if (generation.current !== current || controller.signal.aborted)
            return;
          setSnapshot(next);
          if (next.voteStatus === "COMPLETED") {
            await loadConfirmation(meetingId, current, controller.signal);
          }
        } catch (caught: unknown) {
          if (generation.current === current && !controller.signal.aborted) {
            setError(
              caught instanceof Error
                ? caught.message
                : "투표 현황을 불러오지 못했어요.",
            );
          }
        } finally {
          if (generation.current === current) setLoading(false);
        }
      }
      void load();
      return () => {
        focused.current = false;
        ++generation.current;
        controller.abort();
      };
    }, [meetingId, reloadKey, loadConfirmation]),
  );

  function refresh() {
    if (!lock.current) setReloadKey((n) => n + 1);
  }
  function goBack() {
    if (lock.current) return;
    if (router.canGoBack()) router.back();
    else if (meetingId)
      router.replace({
        pathname: "/meetingmanage",
        params: { meetingId, title },
      });
    else router.replace("/home");
  }
  function openCandidates() {
    if (!meetingId || lock.current) return;
    router.push({ pathname: "/meetingregion", params: { meetingId, title } });
  }

  const active = snapshot?.meetingId === meetingId ? snapshot : null;
  const disabled =
    busy || loading || !active || userLoading || !user || Boolean(userError);
  const highest = active
    ? Math.max(0, ...active.regions.map((r) => r.voteCount))
    : 0;
  const tied = Boolean(
    active &&
      highest > 0 &&
      active.regions.filter((r) => r.voteCount === highest).length > 1,
  );
  const canConfirm = Boolean(
    isOwner &&
      active &&
      active.voteStatus === "IN_PROGRESS" &&
      active.totalVotes > 0 &&
      highest > 0 &&
      !tied,
  );
  const selected = active?.regions.find((r) => r.regionId === selectedId);
  const confirmed = confirmation?.meetingId === meetingId ? confirmation : null;

  async function perform(action: Action) {
    if (lock.current || disabled || !meetingId || !active) return;
    if (
      action === "start" &&
      (active.voteStatus !== "NOT_STARTED" || active.regions.length === 0)
    )
      return;
    if (action === "vote" && (active.voteStatus !== "IN_PROGRESS" || !selected))
      return;
    if (action === "confirm" && !canConfirm) return;
    lock.current = true;
    setBusy(true);
    setQuestion(null);
    setError(null);
    setResultError(null);
    setNotice("");
    const current = generation.current;
    let succeeded = false;
    let successMessage = "";
    try {
      if (action === "start") {
        await startVotingApi(meetingId);
        successMessage = "투표를 시작했어요.";
      } else if (action === "vote") {
        await voteForRegionApi(meetingId, selected!.regionId);
        successMessage = `${selected!.regionName}에 투표했어요. 기존 표가 있었다면 이번 선택으로 변경됐어요.`;
      } else {
        const response = await confirmVotingApi(meetingId);
        if (generation.current === current) setConfirmation(response);
        successMessage = "투표 결과를 확정했어요.";
      }
      succeeded = true;
      if (generation.current !== current) return;
      setNotice(successMessage);
      // 서버 현황으로 갱신합니다. 로컬 득표 수를 임의로 증가시키지 않습니다.
      const next = await getVoteStatusApi(meetingId);
      if (generation.current === current) {
        setSnapshot(next);
        setSelectedId(null);
        if (next.voteStatus === "COMPLETED") {
          await loadConfirmation(meetingId, current);
        } else {
          setConfirmation(null);
        }
      }
    } catch (caught: unknown) {
      if (generation.current !== current) return;
      const message =
        caught instanceof Error ? caught.message : "서버와 통신하지 못했어요.";
      // 처리 여부가 불명확할 때 오래된 현황으로 다시 쓰기 요청을 보내지 않습니다.
      setSnapshot(null);
      setSelectedId(null);
      setError(
        succeeded
          ? `${successMessage} 다만 최신 현황 조회에 실패했어요. 현황 새로고침을 눌러 주세요. ${message}`
          : `${message} 처리 여부를 확인하려면 현황 새로고침을 눌러 주세요. 요청은 자동 재시도하지 않아요.`,
      );
    } finally {
      lock.current = false;
      if (focused.current) {
        setBusy(false);
        if (generation.current !== current) setReloadKey((n) => n + 1);
      }
    }
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            disabled={busy}
            onPress={goBack}
            style={s.back}
          >
            <Ionicons name="chevron-back" size={24} color={C.primary} />
          </Pressable>
          <Text style={s.title}>지역 투표</Text>
        </View>
        <Text style={s.description}>{title}</Text>
        <View style={s.row}>
          <Text style={s.badge}>
            {active ? LABELS[active.voteStatus] : "상태 확인 필요"}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy || loading}
            onPress={refresh}
            style={[s.smallButton, (busy || loading) && s.disabled]}
          >
            <Text style={s.secondaryText}>현황 새로고침</Text>
          </Pressable>
        </View>
        {(loading || busy) && (
          <ActivityIndicator color={C.primary} style={s.spinner} />
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={s.notice}>
            {notice}
          </Text>
        )}
        {userLoading && (
          <Text style={s.hint}>로그인 정보를 확인하고 있어요.</Text>
        )}
        {!userLoading && (!user || userError) && (
          <Text style={s.error}>
            {userError || "이 화면의 투표 기능은 로그인 후 사용할 수 있어요."}
          </Text>
        )}

        {confirmed && (
          <View style={s.confirmedCard}>
            <Text style={s.sectionTitle}>확정된 만남 지역</Text>
            <Text style={s.winner}>{confirmed.confirmedRegionName}</Text>
          </View>
        )}
        {!!resultError && (
          <Text accessibilityRole="alert" style={s.error}>
            {resultError}
          </Text>
        )}

        {active && (
          <>
            <View style={s.card}>
              <Text style={s.sectionTitle}>{LABELS[active.voteStatus]}</Text>
              <Text style={s.description}>
                총 {active.totalVotes}표 · 후보 {active.regions.length}개
              </Text>
              <Text style={s.hint}>
                득표율은 전체 참여자 수가 아닌 현재 제출된 표를 기준으로
                계산돼요. 다른 참여자의 투표는 현황 새로고침으로 확인해 주세요.
              </Text>
              {active.voteStatus === "NOT_STARTED" && (
                <Text style={s.description}>
                  후보를 확인하고 투표를 시작해 주세요. 시작 후에는 후보를
                  추가·수정·삭제할 수 없어요.
                </Text>
              )}
              {active.voteStatus === "IN_PROGRESS" && (
                <Text style={s.description}>
                  원하는 후보 하나를 선택해 투표해 주세요. 다시 투표하면 기존
                  표가 변경돼요.
                </Text>
              )}
              {active.voteStatus === "COMPLETED" && (
                <Text style={s.description}>
                  {confirmed
                    ? "투표가 종료됐어요. 위에서 확정된 만남 지역을 확인할 수 있어요."
                    : loading || busy
                      ? "확정된 만남 지역을 불러오고 있어요."
                      : "확정 지역을 불러오지 못했어요. 현황 새로고침으로 다시 확인해 주세요."}
                </Text>
              )}
            </View>

            {active.regions.length === 0 && (
              <Text style={s.description}>후보 지역을 먼저 등록해 주세요.</Text>
            )}
            {active.regions.map((region) => {
              const checked = selectedId === region.regionId;
              const selectable =
                active.voteStatus === "IN_PROGRESS" && !disabled;
              return (
                <Pressable
                  key={region.regionId}
                  accessibilityRole="radio"
                  accessibilityLabel={`${region.regionName}, ${region.voteCount}표`}
                  accessibilityState={{ checked, disabled: !selectable }}
                  disabled={!selectable}
                  onPress={() => setSelectedId(region.regionId)}
                  style={[s.card, checked && s.selected]}
                >
                  <View style={s.row}>
                    <Text style={s.regionName}>{region.regionName}</Text>
                    {active.voteStatus === "IN_PROGRESS" && (
                      <Ionicons
                        name={checked ? "radio-button-on" : "radio-button-off"}
                        size={24}
                        color={C.primary}
                      />
                    )}
                  </View>
                  <Text style={s.description}>
                    {region.voteCount}표 · {region.votePercentage}%
                  </Text>
                  <View style={s.track}>
                    <View
                      style={[s.fill, { width: `${region.votePercentage}%` }]}
                    />
                  </View>
                </Pressable>
              );
            })}

            {active.voteStatus === "NOT_STARTED" && (
              <Pressable
                accessibilityRole="button"
                disabled={disabled || active.regions.length === 0}
                onPress={() => setQuestion("start")}
                style={[
                  s.button,
                  (disabled || active.regions.length === 0) && s.disabled,
                ]}
              >
                <Text style={s.buttonText}>투표 시작하기</Text>
              </Pressable>
            )}
            {active.voteStatus === "IN_PROGRESS" && (
              <>
                <Text style={s.hint}>
                  선택 표시는 이번 화면에서 고른 후보예요. 서버 응답에 내 투표
                  정보가 없어 이전 선택은 복원하지 않아요.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled || !selected}
                  onPress={() => void perform("vote")}
                  style={[s.button, (disabled || !selected) && s.disabled]}
                >
                  <Text style={s.buttonText}>
                    {busy ? "처리 중..." : "선택한 후보에 투표 / 변경"}
                  </Text>
                </Pressable>
                {isOwner && (
                  <>
                    {active.totalVotes === 0 && (
                      <Text style={s.hint}>
                        최소 한 표가 있어야 결과를 확정할 수 있어요.
                      </Text>
                    )}
                    {tied && (
                      <Text style={s.hint}>
                        최다 득표 후보가 동점이에요. 투표가 바뀌어 단독 1위가 생겨야
                        확정할 수 있어요.
                      </Text>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      disabled={disabled || !canConfirm}
                      onPress={() => setQuestion("confirm")}
                      style={[
                        s.secondaryButton,
                        (disabled || !canConfirm) && s.disabled,
                      ]}
                    >
                      <Text style={s.secondaryText}>투표 종료 및 결과 확정</Text>
                    </Pressable>
                  </>
                )}
              </>
            )}

            {question && (question === "start" || canConfirm) && (
              <View style={s.confirmedCard}>
                <Text style={s.sectionTitle}>
                  {question === "start"
                    ? "투표를 시작할까요?"
                    : "투표를 종료하고 확정할까요?"}
                </Text>
                <Text style={s.description}>
                  {question === "start"
                    ? "시작하면 후보 목록을 변경할 수 없어요."
                    : "아직 투표하지 않은 참여자가 있어도 종료돼요. 서버가 확정 요청 시점의 단독 최다 득표 후보를 선택하며, 종료 후에는 투표를 바꿀 수 없어요."}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={() => {
                    if (question) void perform(question);
                  }}
                  style={[s.button, disabled && s.disabled]}
                >
                  <Text style={s.buttonText}>
                    {question === "start" ? "시작 확인" : "종료·확정 확인"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => setQuestion(null)}
                  style={s.secondaryButton}
                >
                  <Text style={s.secondaryText}>취소</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={busy || !meetingId}
          onPress={openCandidates}
          style={s.secondaryButton}
        >
          <Text style={s.secondaryText}>후보 목록 보기</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={goBack}
          style={s.secondaryButton}
        >
          <Text style={s.secondaryText}>이전 화면으로 돌아가기</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  back: {
    width: 32,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 24, lineHeight: 32, fontWeight: "700", color: C.primary },
  description: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 21,
    color: C.secondary,
  },
  hint: { marginTop: 10, fontSize: 12, lineHeight: 19, color: C.secondary },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 10,
  },
  badge: {
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    color: C.primary,
    backgroundColor: C.mint,
    fontWeight: "700",
    fontSize: 12,
  },
  spinner: { marginTop: 16 },
  card: {
    marginTop: 14,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  selected: { borderColor: C.primary, backgroundColor: "#E8F4EF" },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: C.text,
  },
  regionName: {
    flex: 1,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: C.text,
  },
  track: {
    height: 8,
    marginTop: 12,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "#E4EBE7",
  },
  fill: { height: 8, backgroundColor: C.primary },
  button: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: C.primary,
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    color: C.white,
    textAlign: "center",
  },
  secondaryButton: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: C.mint,
  },
  smallButton: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: C.mint,
  },
  secondaryText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: C.primary,
  },
  confirmedCard: {
    marginTop: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: C.primary,
    borderRadius: 20,
    backgroundColor: C.mint,
  },
  winner: { marginTop: 10, fontSize: 23, fontWeight: "700", color: C.primary },
  error: { marginTop: 12, fontSize: 13, lineHeight: 21, color: C.error },
  notice: { marginTop: 12, fontSize: 13, lineHeight: 21, color: C.primary },
  disabled: { opacity: 0.5 },
});
