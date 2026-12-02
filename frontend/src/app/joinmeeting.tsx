import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { joinMeetingApi } from "@/api/meeting-join";
import { useCurrentUser } from "@/hooks/use-current-user";
import { saveParticipantToken } from "@/utils/participantToken";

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

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function readInviteCode(input: string): string {
  const value = input.trim();

  if (!value) {
    throw new Error("초대 링크 또는 코드를 입력해 주세요.");
  }

  if (value.length > 2048) {
    throw new Error("입력한 초대 링크가 너무 길어요.");
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    let url: URL;

    try {
      url = new URL(value);
    } catch {
      throw new Error("초대 링크 형식을 확인해 주세요.");
    }

    if (!["http:", "https:", "frontend:", "exp:", "exps:"].includes(url.protocol)) {
      throw new Error("지원하지 않는 링크 형식이에요.");
    }

    const code = url.searchParams.get("code")?.trim();

    if (!code || /\s/.test(code)) {
      throw new Error("링크의 초대 코드를 확인해 주세요.");
    }

    return code;
  }

  if (/\s/.test(value)) {
    throw new Error("초대 코드에는 공백을 넣을 수 없어요.");
  }

  return value;
}

export default function JoinMeetingScreen() {
  const { code, mode } = useLocalSearchParams<{
    code?: string | string[];
    mode?: string | string[];
  }>();
  const incomingCode = first(code);

  if (first(mode) === "guest") {
    return <JoinForm key={incomingCode} incomingCode={incomingCode} guestEntry />;
  }

  return <AccountJoinForm key={incomingCode} incomingCode={incomingCode} />;
}

function AccountJoinForm({ incomingCode }: { incomingCode: string }) {
  const { user, loading, error } = useCurrentUser();

  return (
    <JoinForm
      incomingCode={incomingCode}
      signedIn={!!user}
      checkingSession={loading}
      sessionCheckFailed={!!error}
    />
  );
}

function JoinForm({
  incomingCode,
  guestEntry = false,
  signedIn = false,
  checkingSession: loading = false,
  sessionCheckFailed: userError = false,
}: {
  incomingCode: string;
  guestEntry?: boolean;
  signedIn?: boolean;
  checkingSession?: boolean;
  sessionCheckFailed?: boolean;
}) {
  const router = useRouter();
  const [input, setInput] = useState(incomingCode);
  const [nickname, setNickname] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinedMeetingId, setJoinedMeetingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const lock = useRef(false);

  const complete = joinedMeetingId !== null;
  const disabled = loading || userError || joining;

  function goBack() {
    if (lock.current) return;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(guestEntry ? "/" : "/home");
    }
  }

  function openMeetingManagement() {
    if (joinedMeetingId === null) return;

    router.replace({
      pathname: "/meetingmanage",
      params: { meetingId: String(joinedMeetingId) },
    });
  }

  async function submit() {
    if (disabled || complete || lock.current) return;

    setError("");

    let inviteCode: string;
    try {
      inviteCode = readInviteCode(input);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "초대코드를 확인해 주세요.");
      return;
    }

    lock.current = true;
    setJoining(true);

    try {
      const result = await joinMeetingApi(
        inviteCode,
        signedIn ? undefined : nickname.trim() || undefined,
        guestEntry ? "omit" : "include",
      );

      if (result.guest && result.participantToken) {
        try {
          await saveParticipantToken(result.meetingId, result.participantToken);
        } catch {
          throw new Error(
            "모임에 참여했지만 비회원 참여 정보를 저장하지 못했어요. 다시 제출하기 전에 모임장에게 참여 여부를 확인해 주세요.",
          );
        }
      }

      setJoinedMeetingId(result.meetingId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "모임에 참여하지 못했어요.");
    } finally {
      lock.current = false;
      setJoining(false);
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
            accessibilityLabel="뒤로 가기"
            disabled={joining}
            onPress={goBack}
            style={s.back}
          >
            <Ionicons name="chevron-back" size={24} color={C.primary} />
          </Pressable>
          <Text style={s.headerTitle}>
            {complete ? "참여 완료" : "초대 링크로 참여"}
          </Text>
        </View>

        <View style={s.hero}>
          <View style={s.iconBox}>
            <Ionicons
              name={complete ? "checkmark" : "link-outline"}
              size={36}
              color={C.primary}
            />
          </View>
          <Text accessibilityLiveRegion="polite" style={s.title}>
            {complete ? "모임에 참여했어요" : "친구의 약속에 함께해요"}
          </Text>
        </View>

        {complete ? (
          <Pressable
            accessibilityRole="button"
            onPress={openMeetingManagement}
            style={s.button}
          >
            <Text style={s.buttonText}>일정 관리로 이동</Text>
          </Pressable>
        ) : (
          <View style={s.card}>
            <Text style={s.label}>초대 링크 또는 코드</Text>
            <TextInput
              accessibilityLabel="초대 링크 또는 코드"
              value={input}
              editable={!joining}
              onChangeText={(value) => {
                setInput(value);
                setError("");
              }}
              placeholder="초대 링크 또는 코드 붙여넣기"
              placeholderTextColor={C.secondary}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={2048}
              style={s.input}
            />

            {!loading && !signedIn && !userError && (
              <View style={s.field}>
                <Text style={s.label}>닉네임 (선택)</Text>
                <TextInput
                  accessibilityLabel="참여 닉네임"
                  value={nickname}
                  editable={!joining}
                  onChangeText={(value) => {
                    setNickname(value);
                    setError("");
                  }}
                  placeholder="비워 두면 익명으로 참여해요"
                  placeholderTextColor={C.secondary}
                  maxLength={20}
                  style={s.input}
                />
              </View>
            )}

            {!!(error || userError) && (
              <Text accessibilityRole="alert" style={s.error}>
                {error || "로그인 상태를 확인하지 못했어요. 화면을 다시 열어 주세요."}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled, busy: joining }}
              disabled={disabled}
              onPress={() => void submit()}
              style={[s.button, disabled && s.disabled]}
            >
              {joining && <ActivityIndicator color={C.white} />}
              <Text style={s.buttonText}>
                {joining ? "참여 중…" : loading ? "로그인 상태 확인 중…" : "참여하기"}
              </Text>
            </Pressable>
          </View>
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
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 22, fontWeight: "700", color: C.primary },
  hero: { alignItems: "center", paddingVertical: 24 },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: 26,
    backgroundColor: C.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: "700", color: C.text, textAlign: "center" },
  card: {
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  field: { marginTop: 16 },
  label: { fontSize: 14, fontWeight: "700", color: C.text },
  input: {
    marginTop: 8,
    minHeight: 48,
    padding: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    color: C.text,
  },
  error: { marginTop: 10, color: C.error, fontSize: 13, lineHeight: 20 },
  button: {
    marginTop: 16,
    minHeight: 48,
    padding: 14,
    borderRadius: 14,
    backgroundColor: C.primary,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: C.white, fontWeight: "700", fontSize: 15 },
  disabled: { opacity: 0.5 },
});