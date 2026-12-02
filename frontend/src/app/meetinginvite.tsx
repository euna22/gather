import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { issueMeetingInviteCode } from "@/api/meeting-invite";
import { useMeeting, useMyMeetings } from "@/hooks/use-my-meetings";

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

export default function MeetingInviteScreen() {
  const { meetingId: param } = useLocalSearchParams<{ meetingId?: string | string[] }>();
  const meetingId = Array.isArray(param) ? param[0] : param;
  return <InviteContent key={meetingId ?? ""} meetingId={meetingId} />;
}

function InviteContent({ meetingId }: { meetingId?: string }) {
  const router = useRouter();
  const { meeting, loading, error, reload } = useMeeting(meetingId);
  const owned = useMyMeetings();
  const [code, setCode] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState("");
  const lock = useRef(false);

  const isOwner = owned.meetings.some((item) => item.id === meetingId);
  const canIssue =
    !!meetingId && meeting?.id === meetingId && !loading && !error &&
    isOwner && !owned.loading && !owned.error;

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else if (meetingId) {
      router.replace({ pathname: "/meetingmanage", params: { meetingId } });
    } else {
      router.replace("/home");
    }
  }

  async function issue() {
    if (!meetingId || !canIssue || lock.current || code) return;
    lock.current = true;
    setIssuing(true);
    setIssueError("");
    try {
      setCode(await issueMeetingInviteCode(meetingId));
    } catch (caught) {
      setIssueError(caught instanceof Error ? caught.message : "초대코드를 발급하지 못했어요.");
    } finally {
      lock.current = false;
      setIssuing(false);
    }
  }

  const waiting = loading || owned.loading;
  const loadError = error || owned.error;

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 관리로 돌아가기"
            onPress={goBack}
            style={s.back}
          >
            <Ionicons name="chevron-back" size={24} color={C.primary} />
          </Pressable>
          <Text style={s.headerTitle}>친구 초대</Text>
        </View>

        {waiting ? (
          <View style={s.card}>
            <ActivityIndicator color={C.primary} />
            <Text style={s.description}>모임을 확인하고 있어요.</Text>
          </View>
        ) : loadError || !meeting ? (
          <View style={s.card}>
            <Text accessibilityRole="alert" style={s.error}>
              {loadError || "모임을 찾을 수 없어요."}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => { reload(); owned.reload(); }}
              style={s.secondaryButton}
            >
              <Text style={s.secondaryText}>다시 불러오기</Text>
            </Pressable>
          </View>
        ) : !canIssue ? (
          <View style={s.card}>
            <Text style={s.description}>모임장만 초대코드를 발급할 수 있어요.</Text>
          </View>
        ) : (
          <>
            <View style={s.hero}>
              <View style={s.largeIcon}>
                <Ionicons name="person-add-outline" size={36} color={C.primary} />
              </View>
              <Text style={s.title}>친구와 함께 약속을 정해요</Text>
            </View>

            <View style={s.card}>
              <Text style={s.label}>초대할 모임</Text>
              <Text style={s.meetingTitle}>{meeting.title}</Text>
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>초대코드</Text>
              {code ? (
                <>
                  <View style={s.codeBox}>
                    <Text selectable accessibilityLiveRegion="polite" style={s.code}>{code}</Text>
                  </View>
                  <Text style={s.description}>
                    친구에게 이 코드를 전달해 주세요. 홈의 ‘초대 링크로 참여’에서 코드를 입력하면 돼요.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={s.description}>새 코드를 발급하면 이전 코드는 사용할 수 없어요.</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: issuing, busy: issuing }}
                    disabled={issuing}
                    onPress={() => void issue()}
                    style={[s.primaryButton, issuing && s.disabled]}
                  >
                    {issuing && <ActivityIndicator color={C.white} />}
                    <Text style={s.primaryText}>{issuing ? "발급 중…" : "초대코드 발급하기"}</Text>
                  </Pressable>
                  {!!issueError && (
                    <Text accessibilityRole="alert" style={s.error}>{issueError}</Text>
                  )}
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", padding: 20, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 24, fontWeight: "700", color: C.primary },
  hero: { alignItems: "center", paddingVertical: 24 },
  largeIcon: { width: 80, height: 80, borderRadius: 26, backgroundColor: C.mint, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { fontSize: 23, fontWeight: "700", color: C.text, textAlign: "center" },
  card: { padding: 20, marginBottom: 16, borderRadius: 22, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  label: { color: C.secondary, fontSize: 13 },
  meetingTitle: { marginTop: 8, fontSize: 23, fontWeight: "700", color: C.primary },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  description: { marginTop: 10, fontSize: 14, lineHeight: 23, color: C.secondary },
  error: { marginTop: 10, fontSize: 14, lineHeight: 20, color: C.error },
  codeBox: { padding: 14, marginTop: 16, borderRadius: 12, backgroundColor: C.mint, alignItems: "center" },
  code: { fontSize: 26, letterSpacing: 2, fontWeight: "700", color: C.primary },
  primaryButton: { marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: C.primary, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  primaryText: { color: C.white, fontSize: 15, fontWeight: "700" },
  secondaryButton: { marginTop: 12, padding: 15, borderRadius: 14, backgroundColor: C.mint, alignItems: "center" },
  secondaryText: { color: C.primary, fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
