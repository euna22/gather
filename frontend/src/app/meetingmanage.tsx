import { BACKEND_URL } from "@/config/api";
import { getParticipantToken, removeParticipantToken } from "@/utils/participantToken";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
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

import { useCurrentUser } from "@/hooks/use-current-user";
import { deleteMeetingApi } from "@/api/meeting-delete";
import { useMeeting, useMyMeetings } from "@/hooks/use-my-meetings";
import { apiFetch } from "@/utils/api-client";

type IconName = ComponentProps<typeof Ionicons>["name"];
type FeatureAction = "time" | "region" | "vote" | "places";

type Feature = {
  title: string;
  description: string;
  icon: IconName;
  status: string;
  action: FeatureAction;
};

const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondaryText: "#68756F",
  error: "#A43737",
};

const features: Feature[] = [
  {
    title: "날짜·시간 조율",
    description: "가능한 날짜와 시간을 입력하고 함께 조율해요.",
    icon: "calendar-outline",
    status: "시간 조율",
    action: "time",
  },
  {
    title: "만남 지역 관리",
    description: "만남 지역을 직접 등록하거나 추천받아요.",
    icon: "map-outline",
    status: "후보 관리",
    action: "region",
  },
  {
    title: "지역 투표",
    description: "등록된 만남 지역 후보에 투표해요.",
    icon: "checkmark-outline",
    status: "투표 화면",
    action: "vote",
  },
  {
    title: "모임 일정 공유",
    description: "관심 장소를 공유해요.",
    icon: "storefront-outline",
    status: "장소 공유",
    action: "places",
  },
];

function getActionText(action: FeatureAction): string {
  switch (action) {
    case "time":
      return "가능 시간 입력";
    case "region":
      return "후보 관리";
    case "vote":
      return "투표·현황 보기";
    case "places":
      return "모임 장소 보기";
  }
}

type MemberSummaryState =
  | { status: "loading" }
  | { status: "ready"; count: number; ownerId: number | null; participantIds: number[] }
  | { status: "error" };

function useMeetingMemberSummary(meetingId: string | undefined) {
  const [result, setResult] = useState<{
    meetingId: string;
    state: MemberSummaryState;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!meetingId || !/^[1-9][0-9]*$/.test(meetingId)) return;

      const controller = new AbortController();
      setResult({ meetingId, state: { status: "loading" } });

      async function load(id: string) {
        try {
          const response = await apiFetch(`/api/meetings/${id}/members`, {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error();
          const members: unknown = await response.json();
          if (!Array.isArray(members)) throw new Error();

          if (!controller.signal.aborted) {
            const owners = members.filter((member) => member?.isOwner === true);
            const ownerId = owners.length === 1 ? owners[0].userId : null;
            setResult({
              meetingId: id,
              state: {
                status: "ready",
                count: members.length,
                participantIds: members
                  .filter((member) => member?.isOwner === false && Number.isSafeInteger(member.userId))
                  .map((member) => member.userId),
                ownerId: Number.isSafeInteger(ownerId) && ownerId > 0 ? ownerId : null,
              },
            });
          }
        } catch {
          if (!controller.signal.aborted) {
            setResult({ meetingId: id, state: { status: "error" } });
          }
        }
      }

      void load(meetingId);
      return () => {
        controller.abort();
        setResult(null);
      };
    }, [meetingId]),
  );

  return result && result.meetingId === meetingId
    ? result.state
    : ({ status: "loading" } as const);
}

function guestRequest(path: string, token: string, method: "GET" | "DELETE", signal?: AbortSignal) {
  return fetch(BACKEND_URL + path, {
    method,
    signal,
    credentials: "omit",
    headers: {
      Accept: "application/json",
      "X-Participant-Token": token,
      "ngrok-skip-browser-warning": "true",
    },
  });
}

async function leaveMeeting(id: string, guestToken: string | null) {
  const path = `/api/meetings/${encodeURIComponent(id)}/members/me`;
  const response = guestToken
    ? await guestRequest(path, guestToken, "DELETE")
    : await apiFetch(path, { method: "DELETE" });

  if (response.status !== 200) {
    const message = (await response.text()).trim();
    throw new Error(message && message.length <= 300 && !message.includes("<")
      ? message : `모임 나가기에 실패했어요. (${response.status})`);
  }
  const result = await response.json().catch(() => null);
  if (typeof result?.message !== "string") {
    throw new Error("완료 여부를 확인할 수 없어요. 모임 목록을 다시 확인해 주세요.");
  }
}

export default function MeetingManageScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const { meeting, loading, error, reload } =
    useMeeting(meetingId);
  const members = useMeetingMemberSummary(meeting?.id === meetingId ? meetingId : undefined);
  const participantCount = members.status === "ready" ? members.count : null;

  const { meetings: myMeetings, loading: listLoading, error: listError } =
    useMyMeetings();
  const canInvite = Boolean(
    meeting && meeting.id === meetingId && !listLoading && !listError &&
      myMeetings.some((owned) => owned.id === meeting.id),
  );
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const { user, loading: userLoading, error: userError } = useCurrentUser();
  const userId = user?.userId;
  const canDelete = Boolean(
    meeting && meeting.id === meetingId && !loading && !error &&
    !userLoading && !userError && userId != null &&
    members.status === "ready" && members.ownerId === userId,
  );

  const ready = Boolean(meeting && meeting.id === meetingId && !loading && !error && !userLoading);
  const memberCanLeave = ready && !userError && userId != null &&
    members.status === "ready" && members.ownerId !== null &&
    members.ownerId !== userId && members.participantIds.includes(userId);

  const guestId = ready && !user ? meetingId : undefined;
  const [guest, setGuest] = useState<{ id: string; token: string } | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!guestId) return;
      const controller = new AbortController();
      async function verifyGuest(id: string) {
        try {
          const token = await getParticipantToken(Number(id));
          if (!token || controller.signal.aborted) return;
          const response = await guestRequest("/api/meetings/my", token, "GET", controller.signal);
          if (!response.ok) return;
          const list = await response.json();
          if (!controller.signal.aborted && Array.isArray(list) &&
              list.some((item) => String(item?.meetingId) === id)) {
            setGuest({ id, token });
          }
        } catch {
          // 참여 여부를 확인할 수 없으면 나가기 버튼을 숨깁니다.
        }
      }
      void verifyGuest(guestId);
      return () => {
        controller.abort();
        setGuest(null);
      };
    }, [guestId]),
  );

  const guestToken = guest && guest.id === guestId ? guest.token : null;
  const action = canDelete ? "delete" : memberCanLeave || guestToken ? "leave" : null;
  const actionKey = action ? `${meetingId}:${userId ?? "guest"}:${action}` : null;
  const confirmOpen = actionKey !== null && confirmation === actionKey;
  const [left, setLeft] = useState<string | null>(null);

  useEffect(() => {
    setConfirmation(null);
  }, [actionKey, guestToken]);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const actionLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function closeConfirm() {
    if (actionLock.current) return;
    setConfirmation(null);
    setActionError(null);
  }

  async function submitAction() {
    if (!meeting || !confirmOpen || !actionKey || actionLock.current) return;
    actionLock.current = true;
    setSubmitting(true);
    setActionError(null);

    try {
      if (action === "delete") {
        await deleteMeetingApi(meeting.id);
      } else {
        if (left !== actionKey) {
          await leaveMeeting(meeting.id, guestToken);
          if (mounted.current) setLeft(actionKey);
        }
        if (guestToken) {
          try {
            const id = Number(meeting.id);
            if (await getParticipantToken(id) === guestToken) {
              await removeParticipantToken(id);
            }
          } catch {
            throw new Error("모임에서 나갔어요. 기기의 참여 정보를 정리하려면 다시 시도해 주세요.");
          }
        }
      }
      if (mounted.current) {
        setConfirmation(null);
        router.replace("/home");
      }
    } catch (caught) {
      if (mounted.current) {
        setActionError(caught instanceof Error ? caught.message : "요청을 완료하지 못했어요.");
      }
    } finally {
      actionLock.current = false;
      if (mounted.current) setSubmitting(false);
    }
  }

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  function openTime() {
    if (!meeting) return;

    router.push({
      pathname: "/meetingtime",
      params: {
        meetingId: meeting.id,
        title: meeting.title,
      },
    });
  }

  function openRegion() {
    if (!meeting) return;

    router.push({
      pathname: "/meetingregion",
      params: {
        meetingId: meeting.id,
        title: meeting.title,
      },
    });
  }

  function openVote() {
    if (!meeting) return;

    router.push({
      pathname: "/meetingvote",
      params: {
        meetingId: meeting.id,
        title: meeting.title,
      },
    });
  }

  function openPlaces() {
    if (!meeting) return;

    router.push({
      pathname: "/meetingplaces",
      params: {
        meetingId: meeting.id,
        title: meeting.title,
      },
    });
  }

  function openFeature(action: FeatureAction) {
    switch (action) {
      case "time":
        openTime();
        break;
      case "region":
        openRegion();
        break;
      case "vote":
        openVote();
        break;
      case "places":
        openPlaces();
        break;
    }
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
            accessibilityLabel="뒤로 가기"
            onPress={goBack}
            style={styles.backButton}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <Text style={styles.title}>일정 관리</Text>
        </View>

        {loading && (
          <View style={styles.statusCard}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.statusText}>
              일정을 불러오는 중이에요.
            </Text>
          </View>
        )}

        {!loading && (error || !meeting) && (
          <View style={styles.statusCard}>
            <Text
              accessibilityRole="alert"
              style={styles.errorText}
            >
              {error || "일정을 찾을 수 없어요."}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={reload}
              style={styles.retryButton}
            >
              <Text style={styles.actionText}>
                다시 불러오기
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/home")}
              style={styles.homeButton}
            >
              <Text style={styles.actionText}>
                홈으로 돌아가기
              </Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && meeting && (
          <>
            <View style={styles.meetingSection}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {participantCount === null
                    ? "일정"
                    : participantCount === 1
                      ? "개인 일정"
                      : "모임 일정"}
                </Text>
              </View>

              <Text style={styles.meetingTitle}>
                {meeting.title}
              </Text>

              <Text style={styles.participantText}>
                {members.status === "ready"
                  ? `참여자 ${members.count}명`
                  : members.status === "error"
                    ? "참여자 수를 불러오지 못했어요."
                    : "참여자 수를 불러오는 중이에요."}
              </Text>
            </View>

            <Text style={styles.sectionLabel}>
              순서 없이 선택
            </Text>

            <Text style={styles.sectionTitle}>
              필요한 기능을 이용하세요
            </Text>

            {[features.slice(0, 2), features.slice(2)].map(
              (row, rowIndex) => (
                <View
                  key={`feature-row-${rowIndex}`}
                  style={styles.featureRow}
                >
                  {row.map((feature) => (
                    <Pressable
                      key={feature.title}
                      accessibilityRole="button"
                      onPress={() =>
                        openFeature(feature.action)
                      }
                      style={({ pressed }) => [
                        styles.featureCard,
                        pressed && styles.pressed,
                      ]}
                    >
                      <IconBox name={feature.icon} />

                      <Text style={styles.featureTitle}>
                        {feature.title}
                      </Text>

                      <Text style={styles.featureDescription}>
                        {feature.description}
                      </Text>

                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {feature.status}
                        </Text>
                      </View>

                      <View style={styles.cardFooter}>
                        <Text style={styles.actionText}>
                          {getActionText(feature.action)}
                        </Text>

                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={COLORS.primary}
                        />
                      </View>
                    </Pressable>
                  ))}
                </View>
              ),
            )}

            {canInvite && (
              <Pressable
                accessibilityRole="button"
                style={styles.inviteButton}
                onPress={() =>
                  router.push({
                    pathname: "/meetinginvite",
                    params: { meetingId: meeting.id },
                  })
                }
              >
                <Ionicons name="person-add-outline" size={20} color={COLORS.primary} />
                <Text style={styles.actionText}>초대코드 발급받기</Text>
              </Pressable>
            )}

            {action && (
              <Pressable
                accessibilityRole="button"
                style={styles.deleteButton}
                onPress={() => {
                  setActionError(null);
                  setConfirmation(actionKey);
                }}
              >
                <Text style={styles.deleteText}>{canDelete ? "모임 삭제" : "모임 나가기"}</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={confirmOpen}
        transparent
        animationType="fade"
        onRequestClose={closeConfirm}
      >
        <View style={styles.deleteOverlay}>
          <View accessibilityViewIsModal style={styles.deleteDialog}>
            <Text style={styles.sectionTitle}>{canDelete ? "모임을 삭제할까요?" : guestToken ? "게스트로 참여한 모임에서 나갈까요?" : "모임에서 나갈까요?"}</Text>
            <Text style={styles.statusText}>
              {canDelete
                ? `‘${meeting?.title}’ 모임이 모든 참여자에게서 삭제돼요. 삭제 후에는 되돌릴 수 없어요.`
                : `‘${meeting?.title}’에서 나가면 내가 입력한 가능 시간과 투표 기록이 삭제돼요.`}
            </Text>
            {actionError && (
              <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: submitting, busy: submitting }}
              disabled={submitting}
              style={styles.deleteButton}
              onPress={() => void submitAction()}
            >
              <Text style={styles.deleteText}>{submitting ? "처리 중…" : canDelete ? "삭제하기" : left === actionKey ? "다시 시도" : "나가기"}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              style={[styles.retryButton, { alignItems: "center" }]}
              onPress={closeConfirm}
            >
              <Text style={styles.actionText}>취소</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function IconBox({ name }: { name: IconName }) {
  return (
    <View style={styles.iconBox}>
      <Ionicons
        name={name}
        size={24}
        color={COLORS.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inviteButton: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.mint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  deleteButton: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.error,
    backgroundColor: COLORS.white,
    alignItems: "center",
  },
  deleteText: {
    color: COLORS.error,
    fontSize: 14,
    fontWeight: "700",
  },
  deleteOverlay: {
    flex: 1,
    padding: 20,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteDialog: {
    width: "100%",
    maxWidth: 420,
    padding: 20,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    gap: 8,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 32,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  backButton: {
    width: 27,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },
  statusCard: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
    textAlign: "center",
  },
  errorText: {
    fontSize: 13,
    lineHeight: 21,
    color: COLORS.error,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  homeButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  meetingSection: {
    marginTop: 8,
    marginBottom: 20,
  },
  meetingTitle: {
    marginTop: 12,
    fontSize: 26,
    lineHeight: 36,
    fontWeight: "700",
    color: COLORS.text,
  },
  participantText: { 
    marginTop: 6,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  sectionLabel: {
    marginTop: 5,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    color: COLORS.primary,
  },
  sectionTitle: {
    marginTop: 6,
    marginBottom: 20,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  featureCard: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  pressed: {
    opacity: 0.75,
  },
  featureTitle: {
    marginTop: 18,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureDescription: {
    flex: 1,
    marginTop: 6,
    marginBottom: 22,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: COLORS.mint,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
    color: COLORS.primary,
  },
  cardFooter: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actionText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
});
