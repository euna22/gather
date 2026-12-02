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

import { deleteMeetingApi } from "@/api/meeting-delete";
import { BACKEND_URL } from "@/config/api";
import { useMeeting, useMyMeetings } from "@/hooks/use-my-meetings";
import { useSchedule } from "@/stores/availability-store";
import { clock } from "@/utils/availability";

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
    status: "UI 테스트",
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
    title: "모임 일정 확정",
    description: "관심 장소를 공유하고 일정을 확정지어요.",
    icon: "storefront-outline",
    status: "일정 확정",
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

type MemberCountState =
  | { status: "loading" }
  | { status: "ready"; count: number }
  | { status: "error" };

function useMeetingMemberCount(meetingId: string | undefined) {
  const [result, setResult] = useState<{
    meetingId: string;
    state: MemberCountState;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!meetingId || !/^[1-9][0-9]*$/.test(meetingId)) return;

      const controller = new AbortController();
      setResult({ meetingId, state: { status: "loading" } });

      async function load(id: string) {
        try {
          const response = await fetch(`${BACKEND_URL}/api/meetings/${id}/members`, {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error();
          const members: unknown = await response.json();
          if (!Array.isArray(members)) throw new Error();

          if (!controller.signal.aborted) {
            setResult({ meetingId: id, state: { status: "ready", count: members.length } });
          }
        } catch {
          if (!controller.signal.aborted) {
            setResult({ meetingId: id, state: { status: "error" } });
          }
        }
      }

      void load(meetingId);
      return () => controller.abort();
    }, [meetingId]),
  );

  return result && result.meetingId === meetingId
    ? result.state
    : ({ status: "loading" } as const);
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
  const members = useMeetingMemberCount(meeting?.id === meetingId ? meetingId : undefined);
  const participantCount = members.status === "ready" ? members.count : null;

  const { meetings: ownedMeetings, loading: ownershipLoading, error: ownershipError } =
    useMyMeetings();
  const canDelete = Boolean(
    meeting && meeting.id === meetingId && !ownershipLoading && !ownershipError &&
      ownedMeetings.some((owned) => owned.id === meeting.id),
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function closeDelete() {
    if (deleteLock.current) return;
    setConfirmOpen(false);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!meeting || !canDelete || deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteMeetingApi(meeting.id);
      if (mounted.current) {
        setConfirmOpen(false);
        router.replace("/home");
      }
    } catch (caught) {
      if (mounted.current) {
        setDeleteError(caught instanceof Error ? caught.message : "모임을 삭제하지 못했어요.");
      }
    } finally {
      deleteLock.current = false;
      if (mounted.current) setDeleting(false);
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

            <View style={styles.summaryCard}>
              <DateTimeSummary
                meetingId={meeting.id}
                onPress={openTime}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="만남 지역 관리 열기"
                onPress={openRegion}
                style={styles.summaryRow}
              >
                <IconBox name="map-outline" />

                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>
                    만남 지역 관리
                  </Text>
                  <Text style={styles.summaryDescription}>
                    후보 확인 및 지역 추천
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.primary}
                />
              </Pressable>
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

            {canDelete && (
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

            {canDelete && (
              <Pressable
                accessibilityRole="button"
                style={styles.deleteButton}
                onPress={() => {
                  setDeleteError(null);
                  setConfirmOpen(true);
                }}
              >
                <Text style={styles.deleteText}>모임 삭제</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={confirmOpen && canDelete}
        transparent
        animationType="fade"
        onRequestClose={closeDelete}
      >
        <View style={styles.deleteOverlay}>
          <View accessibilityViewIsModal style={styles.deleteDialog}>
            <Text style={styles.sectionTitle}>모임을 삭제할까요?</Text>
            <Text style={styles.statusText}>
              ‘{meeting?.title}’ 모임이 모든 참여자에게서 삭제돼요. 삭제 후에는 되돌릴 수 없어요.
            </Text>
            {deleteError && (
              <Text accessibilityRole="alert" style={styles.errorText}>{deleteError}</Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: deleting, busy: deleting }}
              disabled={deleting}
              style={styles.deleteButton}
              onPress={() => void confirmDelete()}
            >
              <Text style={styles.deleteText}>{deleting ? "삭제 중…" : "삭제하기"}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={deleting}
              style={[styles.retryButton, { alignItems: "center" }]}
              onPress={closeDelete}
            >
              <Text style={styles.actionText}>취소</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// 기존 날짜·시간 조율 테스트 데이터 표시를 유지합니다.
function DateTimeSummary({
  meetingId,
  onPress,
}: {
  meetingId: string;
  onPress: () => void;
}) {
  const schedule = useSchedule(meetingId);
  const confirmed = schedule.confirmed;

  const description = confirmed
    ? `${confirmed.date} · ${clock(confirmed.start)}~${clock(
        confirmed.end,
      )}`
    : "가능한 날짜와 시간을 입력해 주세요.";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="날짜·시간 조율 열기"
      onPress={onPress}
      style={[styles.summaryRow, styles.divider]}
    >
      <IconBox name="calendar-outline" />

      <View style={styles.summaryText}>
        <Text style={styles.summaryTitle}>
          {confirmed
            ? "날짜·시간 · 테스트 확정"
            : "날짜·시간"}
        </Text>

        <Text
          style={[
            styles.summaryDescription,
            confirmed && styles.confirmedText,
          ]}
        >
          {description}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={18}
        color={COLORS.primary}
      />
    </Pressable>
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
  summaryCard: {
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  summaryText: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: COLORS.text,
  },
  summaryDescription: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  confirmedText: {
    fontWeight: "700",
    color: COLORS.primary,
  },
  testNotice: {
    marginTop: 5,
    fontSize: 10,
    lineHeight: 16,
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
    marginTop: 28,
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