import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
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

import { recommendMeetingApi } from "../api/meeting-recommendations";

import type { RegionCandidate } from "@/api/region-candidates";
import {
  getVoteStatusApi,
  type VoteStatus,
} from "@/api/region-votes";
import RegionMapPicker from "@/components/region-map-picker";
import { useRegionCandidates } from "@/hooks/use-region-candidates";
import type { MapSelection } from "@/utils/map-selection";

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

export default function MeetingRegionScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
    title?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const title =
    (
      Array.isArray(params.title)
        ? params.title[0]
        : params.title
    )?.trim() || "일정";

  const {
    candidates,
    loading,
    ready,
    error,
    busy,
    reload,
    addCandidate,
    updateCandidate,
    removeCandidate,
  } = useRegionCandidates(meetingId);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MapSelection | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [voteStatus, setVoteStatus] = useState<VoteStatus | null>(null);
  const [voteError, setVoteError] = useState("");
  const [voteReload, setVoteReload] = useState(0);

  const [recommending, setRecommending] = useState(false);
  const [recommendError, setRecommendError] = useState("");
  const [recommendNotice, setRecommendNotice] = useState("");
  const [recommendWarnings, setRecommendWarnings] = useState<string[]>([]);
  const [mustRefresh, setMustRefresh] = useState(false);
  const actionLock = useRef(false);
  const recommendationRequest = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const operationBusy = busy || recommending;

  useFocusEffect(useCallback(() => {
    ++generation.current;
    actionLock.current = false;
    setRecommending(false);
    setRecommendError("");
    setRecommendNotice("");
    setRecommendWarnings([]);
    setMustRefresh(false);
    return () => {
      ++generation.current;
      recommendationRequest.current?.abort();
    };
  }, [meetingId]));

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();

      setVoteStatus(null);
      setVoteError("");
      setFormOpen(false);
      setMapOpen(false);
      setSelected(null);
      setEditingId(null);
      setDeletingId(null);

      async function loadStatus() {
        try {
          if (!meetingId) throw new Error("모임 ID가 없어요.");

          const response = await getVoteStatusApi(
            meetingId,
            controller.signal,
          );

          if (!controller.signal.aborted) {
            setVoteStatus(response.voteStatus);
          }
        } catch (caught: unknown) {
          if (!controller.signal.aborted) {
            setVoteError(
              caught instanceof Error
                ? caught.message
                : "투표 상태를 확인하지 못했어요.",
            );
          }
        }
      }

      void loadStatus();

      return () => controller.abort();
    }, [meetingId, voteReload]),
  );

  const disabled =
    operationBusy || !ready || mustRefresh || voteStatus !== "NOT_STARTED";

  function refreshAll() {
    if (operationBusy || actionLock.current) return;
    setMustRefresh(false);
    setRecommendError("");
    reload();
    setVoteReload((value) => value + 1);
  }

  function goBack() {
    if (operationBusy || actionLock.current) return;
    if (router.canGoBack()) {
      router.back();
    } else if (meetingId) {
      router.replace({
        pathname: "/meetingmanage",
        params: { meetingId, title },
      });
    } else {
      router.replace("/home");
    }
  }

  function openForm(candidate?: RegionCandidate) {
    if (disabled || actionLock.current) return;

    setEditingId(candidate?.regionId ?? null);
    setSelected(
      candidate
        ? {
            regionName: candidate.regionName,
            latitude: candidate.latitude,
            longitude: candidate.longitude,
            address: "",
          }
        : null,
    );
    setFormError("");
    setDeletingId(null);
    setFormOpen(true);
    setMapOpen(!candidate);
  }

  function closeForm() {
    if (operationBusy || actionLock.current) return;
    setFormOpen(false);
    setMapOpen(false);
    setSelected(null);
    setEditingId(null);
    setFormError("");
  }

  function selectLocation(location: MapSelection) {
    if (disabled || actionLock.current) return;
    setSelected(location);
    setMapOpen(false);
    setFormError("");
  }

  async function save() {
    if (disabled || actionLock.current) return;

    setFormError("");

    if (!selected) {
      setFormError("지도에서 지역이나 장소를 선택해 주세요.");
      return;
    }

    const input = {
      regionName: selected.regionName,
      latitude: selected.latitude,
      longitude: selected.longitude,
    };

    actionLock.current = true;
    const current = generation.current;
    try {
      const ok = editingId
        ? await updateCandidate(editingId, input)
        : await addCandidate(input);
      if (generation.current === current && ok) {
        setFormOpen(false);
        setMapOpen(false);
        setSelected(null);
        setEditingId(null);
      }
    } finally {
      if (generation.current === current) actionLock.current = false;
    }
  }

  async function deleteCandidate(regionId: string) {
    if (disabled || actionLock.current) return;
    actionLock.current = true;
    const current = generation.current;
    try {
      const ok = await removeCandidate(regionId);
      if (generation.current === current && ok) setDeletingId(null);
    } finally {
      if (generation.current === current) actionLock.current = false;
    }
  }

  async function startRecommendation() {
    if (!meetingId || disabled || actionLock.current) return;
    actionLock.current = true;
    setRecommending(true);
    setRecommendError("");
    setRecommendNotice("");
    setRecommendWarnings([]);
    setFormOpen(false);
    setMapOpen(false);
    setDeletingId(null);
    const current = generation.current;
    const controller = new AbortController();
    recommendationRequest.current = controller;
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      const result = await recommendMeetingApi(meetingId, controller.signal);
      if (generation.current !== current) return;
      setRecommendWarnings(result.warnings);
      setRecommendNotice(
        `${result.regions.length}개 지역을 추천했어요. 저장된 후보 목록을 다시 불러옵니다.`,
      );
    } catch (caught: unknown) {
      if (generation.current !== current) return;
      setMustRefresh(true);
      const detail = controller.signal.aborted
        ? "추천 응답 시간이 초과되었어요."
        : caught instanceof Error ? caught.message : "추천 요청에 실패했어요.";
      setRecommendError(
        `${detail} 후보 목록에서 처리 결과를 확인하고, 다시 시도하기 전에 새로고침해 주세요.`,
      );
    } finally {
      clearTimeout(timer);
      if (generation.current === current) {
        recommendationRequest.current = null;
        actionLock.current = false;
        setRecommending(false);
        reload();
        setVoteReload((value) => value + 1);
      }
    }
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 관리로 돌아가기"
            disabled={operationBusy}
            onPress={goBack}
            style={s.back}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={C.primary}
            />
          </Pressable>
          <Text style={s.title}>만남 지역 관리</Text>
        </View>

        <Text style={s.description}>{title}</Text>
        <Text style={s.hint}>
          투표가 시작되거나 완료되면 후보를 추가·수정·삭제할 수 없어요.
        </Text>

        {voteStatus === null && !voteError && (
          <Text style={s.hint}>투표 상태 확인 중...</Text>
        )}

        {!!voteError && (
          <Text accessibilityRole="alert" style={s.error}>
            {voteError} 후보 목록 옆 새로고침을 눌러 주세요.
          </Text>
        )}

        {voteStatus === "IN_PROGRESS" && (
          <Text style={s.hint}>
            투표 진행 중 · 후보 편집이 잠겼어요.
          </Text>
        )}

        {voteStatus === "COMPLETED" && (
          <Text style={s.hint}>
            투표 종료 · 후보 편집이 잠겼어요.
          </Text>
        )}

        <View style={s.card}>
          <Text style={s.sectionTitle}>내 출발지·선호도</Text>
          <Text style={s.description}>
            각 참여자가 자신의 정보를 저장해 주세요. 이미 저장했다면 다시 입력하지 않고 추천을 시작할 수 있어요.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={!meetingId || operationBusy}
            onPress={() => {
              if (!meetingId || actionLock.current) return;
              router.push({ pathname: "/recommendtest", params: { meetingId, title } });
            }}
            style={[s.secondaryButton, (!meetingId || operationBusy) && s.disabled]}
          >
            <Text style={s.secondaryText}>내 출발지·선호도 입력</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={s.sectionTitle}>모임 지역 추천</Text>
          <Text style={s.description}>
            모임 참여자들이 저장한 정보를 바탕으로 최대 4개 지역을 추천하고 후보 목록에 자동 저장해요.
            {"\n"}다시 추천하면 기존 추천 후보가 교체되고, 직접 등록한 후보는 유지돼요.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={disabled || !meetingId}
            onPress={() => void startRecommendation()}
            style={[s.button, (disabled || !meetingId) && s.disabled]}
          >
            {recommending && <ActivityIndicator color={C.white} />}
            <Text style={s.buttonText}>{recommending ? "추천 중..." : "추천 시작"}</Text>
          </Pressable>
          {!!recommendError && <Text accessibilityRole="alert" style={s.error}>{recommendError}</Text>}
          {!!recommendNotice && <Text style={s.hint}>{recommendNotice}</Text>}
          {recommendWarnings.map((warning, index) => <Text key={`${index}:${warning}`} style={s.hint}>{warning}</Text>)}
        </View>

        <View style={s.card}>
          <Text style={s.sectionTitle}>원하는 지역 직접 등록</Text>
          <Text style={s.description}>
            지역이나 장소를 검색하고 지도에서 위치를 확인해 주세요.
            선택한 위치를 투표 후보로 추가할 수 있어요.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => openForm()}
            style={[s.secondaryButton, disabled && s.disabled]}
          >
            <Text style={s.secondaryText}>지도에서 지역 찾기</Text>
          </Pressable>
        </View>

        {formOpen && (
          <View style={s.card}>
            <Text style={s.sectionTitle}>
              {editingId ? "후보 수정" : "후보 직접 추가"}
            </Text>

            {selected && (
              <View style={s.selection}>
                <Text style={s.hint}>선택한 지역</Text>
                <Text style={s.candidateName}>
                  {selected.regionName}
                </Text>
                {!!selected.address && (
                  <Text style={s.description}>
                    {selected.address}
                  </Text>
                )}
              </View>
            )}

            {!mapOpen && (
              <Pressable
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => setMapOpen(true)}
                style={[s.secondaryButton, disabled && s.disabled]}
              >
                <Text style={s.secondaryText}>
                  {selected ? "다른 위치 검색" : "지도에서 검색"}
                </Text>
              </Pressable>
            )}

            {mapOpen && (
              <View>
                <Text style={s.hint}>
                  검색 결과나 지도 마커를 누르고 ‘이 위치 선택’을 눌러 주세요.
                </Text>

                <View pointerEvents={disabled ? "none" : "auto"}>
                  <RegionMapPicker onSelect={selectLocation} />
                </View>

                {selected && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={operationBusy}
                    onPress={() => setMapOpen(false)}
                    style={s.secondaryButton}
                  >
                    <Text style={s.secondaryText}>
                      기존 선택 유지하고 지도 닫기
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {!!formError && (
              <Text accessibilityRole="alert" style={s.error}>
                {formError}
              </Text>
            )}

            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={disabled || !selected || mapOpen}
              onPress={() => void save()}
              style={[
                s.button,
                (disabled || !selected || mapOpen) && s.disabled,
              ]}
            >
              <Text style={s.buttonText}>
                {busy
                  ? "처리 중..."
                  : editingId
                    ? "변경 내용 저장"
                    : "후보 추가"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={operationBusy}
              onPress={closeForm}
              style={s.secondaryButton}
            >
              <Text style={s.secondaryText}>취소</Text>
            </Pressable>
          </View>
        )}

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>
            지역 후보 {ready ? `· ${candidates.length}개` : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={operationBusy || loading}
            onPress={refreshAll}
            style={s.smallButton}
          >
            <Text style={s.secondaryText}>새로고침</Text>
          </Pressable>
        </View>

        {loading && <ActivityIndicator color={C.primary} />}

        {!!error && !formOpen && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}

        {busy && (
          <Text style={s.hint}>후보 변경을 처리하고 있어요.</Text>
        )}

        {ready && candidates.length === 0 && (
          <View style={s.card}>
            <Text style={s.description}>
              아직 등록된 후보가 없어요.
              지도에서 직접 추가하거나 위에서 추천을 시작해 보세요.
            </Text>
          </View>
        )}

        {candidates.map((candidate) => (
          <View key={candidate.regionId} style={s.card}>
            <Text style={s.candidateName}>
              {candidate.regionName}
            </Text>

            <View style={s.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${candidate.regionName} 수정`}
                disabled={disabled}
                onPress={() => openForm(candidate)}
                style={[s.smallButton, disabled && s.disabled]}
              >
                <Text style={s.secondaryText}>수정</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${candidate.regionName} 삭제`}
                disabled={disabled}
                onPress={() => {
                  setDeletingId(candidate.regionId);
                  setFormOpen(false);
                  setMapOpen(false);
                }}
                style={[s.smallButton, disabled && s.disabled]}
              >
                <Text style={s.deleteText}>삭제</Text>
              </Pressable>
            </View>

            {deletingId === candidate.regionId && (
              <View>
                <Text style={s.description}>
                  이 후보를 삭제할까요?
                </Text>
                <View style={s.actions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled}
                    onPress={() => void deleteCandidate(candidate.regionId)}
                    style={[s.smallButton, disabled && s.disabled]}
                  >
                    <Text style={s.deleteText}>
                      {busy ? "처리 중..." : "삭제 확인"}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={operationBusy}
                    onPress={() => setDeletingId(null)}
                    style={s.smallButton}
                  >
                    <Text style={s.secondaryText}>취소</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ))}


        <Pressable
          accessibilityRole="button"
          disabled={operationBusy || !meetingId || !ready || mustRefresh || voteStatus === null}
          onPress={() => {
            if (meetingId) {
              router.push({
                pathname: "/meetingvote",
                params: { meetingId, title },
              });
            }
          }}
          style={[s.button, (operationBusy || !meetingId || !ready || mustRefresh || voteStatus === null) && s.disabled]}
        >
          <Text style={s.buttonText}>지역 투표 · 현황 보기</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={operationBusy}
          onPress={goBack}
          style={s.secondaryButton}
        >
          <Text style={s.secondaryText}>일정 관리로 돌아가기</Text>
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
    marginBottom: 16,
  },
  back: {
    width: 32,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 24, fontWeight: "700", color: C.primary },
  description: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 21,
    color: C.secondary,
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 19,
    color: C.secondary,
  },
  card: {
    marginTop: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.white,
  },
  selection: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: C.mint,
    gap: 4,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: C.text,
  },
  sectionHeader: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  candidateName: {
    fontSize: 17,
    fontWeight: "700",
    color: C.text,
  },
  button: {
    marginTop: 16,
    padding: 15,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.white,
  },
  secondaryButton: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: C.mint,
    alignItems: "center",
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.primary,
  },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  smallButton: {
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: C.mint,
  },
  error: {
    marginTop: 12,
    color: C.error,
    fontSize: 13,
    lineHeight: 21,
  },
  deleteText: {
    color: C.error,
    fontSize: 13,
    fontWeight: "700",
  },
  disabled: { opacity: 0.5 },
});