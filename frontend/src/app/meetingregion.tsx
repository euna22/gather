import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RegionCandidate } from "@/api/region-candidates";
import { useRegionCandidates } from "@/hooks/use-region-candidates";

import { getVoteStatusApi, type VoteStatus } from "@/api/region-votes";

const C = { background: "#F0FAF6", white: "#FFFFFF", primary: "#124E46", mint: "#DDF5ED", border: "#D5E8E0", text: "#19221E", secondary: "#68756F", error: "#A43737" };

export default function MeetingRegionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meetingId?: string | string[]; title?: string | string[] }>();
  const meetingId = Array.isArray(params.meetingId) ? params.meetingId[0] : params.meetingId;
  const title = (Array.isArray(params.title) ? params.title[0] : params.title)?.trim() || "일정";
  const { candidates, loading, ready, error, busy, reload, addCandidate, updateCandidate, removeCandidate } = useRegionCandidates(meetingId);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [voteStatus, setVoteStatus] = useState<VoteStatus | null>(null);
  const [voteError, setVoteError] = useState("");
  const [voteReload, setVoteReload] = useState(0);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setVoteStatus(null);
    setVoteError("");
    async function loadStatus() {
      try {
        if (!meetingId) throw new Error("모임 ID가 없어요.");
        const response = await getVoteStatusApi(meetingId, controller.signal);
        if (!controller.signal.aborted) setVoteStatus(response.voteStatus);
      } catch (caught: unknown) {
        if (!controller.signal.aborted) setVoteError(caught instanceof Error ? caught.message : "투표 상태 조회 실패");
      }
    }
    void loadStatus();
    return () => controller.abort();
  }, [meetingId, voteReload]));
  const disabled = busy || !ready || voteStatus !== "NOT_STARTED";
  function refreshAll() {
    if (busy) return;
    reload();
    setVoteReload((n) => n + 1);
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (meetingId) router.replace({ pathname: "/meetingmanage", params: { meetingId, title } });
    else router.replace("/home");
  }

  function openForm(candidate?: RegionCandidate) {
    setEditingId(candidate?.regionId ?? null);
    setName(candidate?.regionName ?? "");
    setLatitude(candidate ? String(candidate.latitude) : "");
    setLongitude(candidate ? String(candidate.longitude) : "");
    setFormError("");
    setDeletingId(null);
    setFormOpen(true);
  }

  async function save() {
    if (disabled) return;
    setFormError("");
    if (!latitude.trim() || !longitude.trim()) {
      setFormError("위도와 경도를 모두 입력해 주세요.");
      return;
    }
    const input = { regionName: name, latitude: Number(latitude), longitude: Number(longitude) };
    const ok = editingId ? await updateCandidate(editingId, input) : await addCandidate(input);
    if (ok) { setFormOpen(false); setEditingId(null); }
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="일정 관리로 돌아가기" disabled={busy} onPress={goBack} style={s.back}>
            <Ionicons name="chevron-back" size={24} color={C.primary} />
          </Pressable>
          <Text style={s.title}>만남 지역 관리</Text>
        </View>
        <Text style={s.description}>{title}</Text>
        <Text style={s.hint}>투표가 시작되거나 완료되면 후보를 추가·수정·삭제할 수 없어요.</Text>

        {voteStatus === null && !voteError && <Text style={s.hint}>투표 상태 확인 중...</Text>}
        {!!voteError && <Text accessibilityRole="alert" style={s.error}>{voteError} 후보 목록 옆 새로고침을 눌러 주세요.</Text>}
        {voteStatus === "IN_PROGRESS" && <Text style={s.hint}>투표 진행 중 · 후보 편집이 잠겼어요.</Text>}
        {voteStatus === "COMPLETED" && <Text style={s.hint}>투표 종료 · 후보 편집이 잠겼어요.</Text>}
        <View style={s.card}>
          <Text style={s.sectionTitle}>원하는 지역 직접 등록</Text>
          <Text style={s.description}>장소 검색은 아직 연결되지 않았어요. 현재는 지역 이름과 좌표를 입력해서 등록을 테스트할 수 있어요.</Text>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={() => openForm()} style={[s.secondaryButton, disabled && s.disabled]}>
            <Text style={s.secondaryText}>이름·좌표로 후보 추가</Text>
          </Pressable>
        </View>

        {formOpen && (
          <View style={s.card}>
            <Text style={s.sectionTitle}>{editingId ? "후보 수정" : "후보 직접 추가"}</Text>
            <Text style={s.hint}>다른 지역으로 바꾸는 경우 이름과 좌표를 함께 수정해 주세요.</Text>
            <Text style={s.label}>지역 이름</Text>
            <TextInput accessibilityLabel="후보 지역 이름" value={name} onChangeText={setName} editable={!disabled} placeholder="예: 강남역" style={s.input} />
            <Text style={s.label}>위도 (latitude)</Text>
            <TextInput accessibilityLabel="후보 위도" value={latitude} onChangeText={setLatitude} editable={!disabled} placeholder="예: 37.4979" autoCapitalize="none" style={s.input} />
            <Text style={s.label}>경도 (longitude)</Text>
            <TextInput accessibilityLabel="후보 경도" value={longitude} onChangeText={setLongitude} editable={!disabled} placeholder="예: 127.0276" autoCapitalize="none" style={s.input} />
            {!!formError && <Text accessibilityRole="alert" style={s.error}>{formError}</Text>}
            <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void save()} style={[s.button, disabled && s.disabled]}>
              <Text style={s.buttonText}>{busy ? "처리 중..." : "저장하기"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => setFormOpen(false)} style={s.secondaryButton}>
              <Text style={s.secondaryText}>취소</Text>
            </Pressable>
          </View>
        )}

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>지역 후보 {ready ? `· ${candidates.length}개` : ""}</Text>
          <Pressable accessibilityRole="button" disabled={busy || loading} onPress={refreshAll} style={s.smallButton}>
            <Text style={s.secondaryText}>새로고침</Text>
          </Pressable>
        </View>
        {loading && <ActivityIndicator color={C.primary} />}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {busy && <Text style={s.hint}>후보 변경을 처리하고 있어요.</Text>}
        {ready && candidates.length === 0 && <View style={s.card}><Text style={s.description}>아직 등록된 후보가 없어요. 직접 추가하거나 아래에서 추천받아 보세요.</Text></View>}

        {candidates.map((candidate) => (
          <View key={candidate.regionId} style={s.card}>
            <Text style={s.candidateName}>{candidate.regionName}</Text>
            <Text style={s.hint}>위도 {candidate.latitude} · 경도 {candidate.longitude}</Text>
            <View style={s.actions}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${candidate.regionName} 수정`} disabled={disabled} onPress={() => openForm(candidate)} style={[s.smallButton, disabled && s.disabled]}>
                <Text style={s.secondaryText}>수정</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${candidate.regionName} 삭제`} disabled={disabled} onPress={() => { setDeletingId(candidate.regionId); setFormOpen(false); }} style={[s.smallButton, disabled && s.disabled]}>
                <Text style={s.deleteText}>삭제</Text>
              </Pressable>
            </View>
            {deletingId === candidate.regionId && (
              <View>
                <Text style={s.description}>이 후보를 삭제할까요?</Text>
                <View style={s.actions}>
                  <Pressable accessibilityRole="button" disabled={disabled} onPress={async () => { if (await removeCandidate(candidate.regionId)) setDeletingId(null); }} style={s.smallButton}>
                    <Text style={s.deleteText}>{busy ? "처리 중..." : "삭제 확인"}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => setDeletingId(null)} style={s.smallButton}>
                    <Text style={s.secondaryText}>취소</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ))}

        <View style={s.card}>
          <Text style={s.sectionTitle}>이동 조건으로 추천받기</Text>
          <Text style={s.description}>세 참여자의 출발지와 선호도로 추천을 테스트하고, 원하는 결과를 이 모임의 후보로 저장해요.</Text>
          <Pressable accessibilityRole="button" disabled={!meetingId || busy} onPress={() => { if (meetingId) router.push({ pathname: "/recommendtest", params: { meetingId, title } }); }} style={[s.button, (!meetingId || busy) && s.disabled]}>
            <Text style={s.buttonText}>추천 시작</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" disabled={busy || !meetingId}
          onPress={() => { if (meetingId) router.push({ pathname: "/meetingvote", params: { meetingId, title } }); }}
          style={[s.button, (busy || !meetingId) && s.disabled]}>
          <Text style={s.buttonText}>지역 투표 · 현황 보기</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={goBack} style={s.secondaryButton}>
          <Text style={s.secondaryText}>일정 관리로 돌아가기</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", padding: 20, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  back: { width: 32, height: 44, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: C.primary },
  description: { marginTop: 8, fontSize: 13, lineHeight: 21, color: C.secondary },
  hint: { marginTop: 8, fontSize: 12, lineHeight: 19, color: C.secondary },
  card: { marginTop: 16, padding: 18, borderWidth: 1, borderColor: C.border, borderRadius: 20, backgroundColor: C.white },
  sectionTitle: { fontSize: 18, lineHeight: 26, fontWeight: "700", color: C.text },
  sectionHeader: { marginTop: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  candidateName: { fontSize: 17, fontWeight: "700", color: C.text },
  label: { marginTop: 14, marginBottom: 6, fontSize: 13, fontWeight: "600", color: C.primary },
  input: { minHeight: 48, padding: 12, borderWidth: 1, borderColor: C.border, borderRadius: 12, fontSize: 15, color: C.text, backgroundColor: C.white },
  button: { marginTop: 16, padding: 15, borderRadius: 14, backgroundColor: C.primary, alignItems: "center" },
  buttonText: { fontSize: 15, fontWeight: "700", color: C.white },
  secondaryButton: { marginTop: 12, padding: 14, borderRadius: 12, backgroundColor: C.mint, alignItems: "center" },
  secondaryText: { fontSize: 13, fontWeight: "700", color: C.primary },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  smallButton: { paddingHorizontal: 16, minHeight: 44, justifyContent: "center", borderRadius: 10, backgroundColor: C.mint },
  error: { marginTop: 12, color: C.error, fontSize: 13, lineHeight: 21 },
  deleteText: { color: C.error, fontSize: 13, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});