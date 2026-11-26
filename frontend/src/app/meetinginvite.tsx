import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMeeting } from "@/hooks/use-my-meetings";

const C = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondary: "#68756F",
};

export default function MeetingInviteScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const { meeting, loading, error, reload } = useMeeting(meetingId);
  const [notice, setNotice] = useState("");

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else if (meetingId) {
      router.replace({
        pathname: "/meetingmanage",
        params: { meetingId },
      });
    } else {
      router.replace("/home");
    }
  }

  function requestInvitation() {
    // 초대 발급 API가 준비되면 이 위치에서 호출합니다.
    setNotice(
      "초대 링크 발급 기능을 준비하고 있어요. " +
        "현재는 참여 화면 미리보기를 확인할 수 있어요.",
    );
  }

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

        {loading && (
          <View style={s.card}>
            <ActivityIndicator color={C.primary} />
            <Text style={s.description}>모임을 확인하고 있어요.</Text>
          </View>
        )}

        {!loading && (error || !meeting) && (
          <View style={s.card}>
            <Text accessibilityRole="alert" style={s.description}>
              {error || "모임을 찾을 수 없어요."}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={reload}
              style={s.secondaryButton}
            >
              <Text style={s.secondaryText}>다시 불러오기</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && meeting && (
          <>
            <View style={s.hero}>
              <View style={s.largeIcon}>
                <Ionicons
                  name="person-add-outline"
                  size={36}
                  color={C.primary}
                />
              </View>
              <Text style={s.title}>친구와 함께 약속을 정해요</Text>
              <Text style={s.description}>
                초대 링크를 전달하면 친구가 모임에 참여할 수 있어요.
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.label}>초대할 모임</Text>
              <Text style={s.meetingTitle}>{meeting.title}</Text>
              <Text style={s.description}>
                {meeting.participantCount == null
                  ? "참여자 수는 아직 연결되지 않았어요."
                  : `현재 참여자 ${meeting.participantCount}명`}
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>초대 링크</Text>

              <View style={s.linkBox}>
                <Ionicons name="link-outline" size={22} color={C.primary} />
                <Text style={s.linkText}>
                  발급된 초대 링크가 여기에 표시돼요.
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={requestInvitation}
                style={s.primaryButton}
              >
                <Text style={s.primaryText}>초대 링크 만들기</Text>
              </Pressable>

              <View style={s.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: true }}
                  disabled
                  style={[s.secondaryButton, s.half, s.disabled]}
                >
                  <Text style={s.secondaryText}>링크 복사</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: true }}
                  disabled
                  style={[s.secondaryButton, s.half, s.disabled]}
                >
                  <Text style={s.secondaryText}>공유하기</Text>
                </Pressable>
              </View>

              <Text style={s.small}>
                실제 초대 링크가 발급되면 복사와 공유를 사용할 수 있어요.
              </Text>

              {!!notice && (
                <Text accessibilityRole="alert" style={s.description}>
                  {notice}
                </Text>
              )}
            </View>

            <View style={s.notice}>
              <Text style={s.sectionTitle}>참여 방법</Text>
              <Text style={s.description}>
                • 회원은 로그인된 계정의 이름으로 참여해요.
                {"\n"}• 비회원은 사용할 닉네임을 입력해요.
                {"\n"}• 참여 후 함께 날짜와 지역을 정해요.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/joinmeeting",
                  params: { preview: "1" },
                })
              }
              style={s.secondaryButton}
            >
              <Text style={s.secondaryText}>참여 화면 미리보기</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={goBack}
              style={s.primaryButton}
            >
              <Text style={s.primaryText}>일정 관리로 돌아가기</Text>
            </Pressable>
          </>
        )}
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
  headerTitle: { fontSize: 24, fontWeight: "700", color: C.primary },
  hero: { alignItems: "center", paddingVertical: 24 },
  largeIcon: {
    width: 80,
    height: 80,
    borderRadius: 26,
    backgroundColor: C.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 23,
    lineHeight: 33,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  card: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  label: { color: C.secondary, fontSize: 13 },
  meetingTitle: {
    marginTop: 8,
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "700",
    color: C.primary,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  description: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 23,
    color: C.secondary,
  },
  small: {
    marginTop: 12,
    fontSize: 12,
    lineHeight: 19,
    color: C.secondary,
  },
  linkBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
  },
  linkText: { flex: 1, fontSize: 13, lineHeight: 21, color: C.secondary },
  primaryButton: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
  },
  primaryText: { color: C.white, fontSize: 15, fontWeight: "700" },
  secondaryButton: {
    marginTop: 12,
    padding: 15,
    borderRadius: 14,
    backgroundColor: C.mint,
    alignItems: "center",
  },
  secondaryText: { color: C.primary, fontSize: 14, fontWeight: "700" },
  notice: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: C.mint,
  },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  disabled: { opacity: 0.45 },
});