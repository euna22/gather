import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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

import { useCurrentUser } from "@/hooks/use-current-user";
import { joinMeetingApi } from "@/api/meeting";
import { saveParticipantToken } from "@/utils/participantToken";

type Step = "input" | "detail" | "complete";
type PreviewRole = "member" | "guest";

const DEMO_CODE = "GATHER-DEMO";
const DEMO_TITLE = "주말에 함께 만나요";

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

// 입력값의 형태만 읽습니다.
// 초대의 유효성은 이후 백엔드에서 검증해야 합니다.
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

    if (
      !["http:", "https:", "frontend:", "exp:", "exps:"].includes(
        url.protocol,
      )
    ) {
      throw new Error("지원하지 않는 링크 형식이에요.");
    }

    const code = url.searchParams.get("code")?.trim();

    if (!code) {
      throw new Error("링크에 초대 코드가 없어요.");
    }

    return code;
  }

  if (/\s/.test(value)) {
    throw new Error("초대 코드에는 공백을 넣을 수 없어요.");
  }

  return value;
}

export default function JoinMeetingScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    code?: string | string[];
    preview?: string | string[];
  }>();

  const incomingCode = first(params.code);
  const incomingPreview = first(params.preview) === "1";

  const {
    user,
    loading: userLoading,
    error: userError,
  } = useCurrentUser();

  const [step, setStep] = useState<Step>("input");
  const [input, setInput] = useState(incomingCode);
  const [preview, setPreview] = useState(false);
  const [role, setRole] = useState<PreviewRole>("guest");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [completedName, setCompletedName] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinedMeetingId, setJoinedMeetingId] = useState<number | null>(null);
  const [joinedMemberId, setJoinedMemberId] = useState<number | null>(null);
  const [joinedParticipantToken, setJoinedParticipantToken] = useState<string | null>(null);

  useEffect(() => {
    setInput(incomingCode);
    setPreview(incomingPreview);
    setStep(incomingPreview ? "detail" : "input");
    setNickname("");
    setError("");
    setCompletedName("");
    setRole("guest");
  }, [incomingCode, incomingPreview]);

  function goBack() {
    if (step === "detail") {
      setStep("input");
      setPreview(false);
      setError("");
      return;
    }

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  async function checkInvitation() {
    if (joining) return;

    setError("");

    try {
      const code = readInviteCode(input);
      setJoining(true);

      const result = await joinMeetingApi(code);

// 비회원 참여 토큰 저장
      if (result.guest && result.participantToken) {
        await saveParticipantToken(
            result.meetingId,
            result.participantToken
        );
      }

      setJoinedMeetingId(result.meetingId);
      setJoinedMemberId(result.memberId);
      setJoinedParticipantToken(result.participantToken);

      setCompletedName(
          result.participantName ||
          (result.guest ? "게스트" : user?.name || "회원"),
      );

      setPreview(false);
      setStep("complete");
    } catch (caught: unknown) {
      setError(
          caught instanceof Error
              ? caught.message
              : "모임 참여에 실패했어요. 다시 시도해 주세요.",
      );
    } finally {
      setJoining(false);
    }
  }

  function openPreview() {
    setPreview(true);
    setRole(user ? "member" : "guest");
    setStep("detail");
    setNickname("");
    setError("");
  }

  function finishPreview() {
    if (!preview) return;

    const name =
      role === "member"
        ? user?.name?.trim() || "테스트 회원"
        : nickname.trim();

    if (!name) {
      setError("모임에서 사용할 닉네임을 입력해 주세요.");
      return;
    }

    // 화면 미리보기용 제한입니다.
    // 실제 참여 API의 닉네임 규칙이 정해지면 맞춥니다.
    if (name.length > 20 && role === "guest") {
      setError("닉네임은 20자 이하로 입력해 주세요.");
      return;
    }

    setError("");
    setCompletedName(name);
    setStep("complete");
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
            onPress={goBack}
            style={s.back}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={C.primary}
            />
          </Pressable>

          <Text style={s.headerTitle}>
            {step === "complete" ? "참여 완료 미리보기" : "초대 링크로 참여"}
          </Text>
        </View>

        {preview && (
          <View style={s.notice}>
            <Ionicons
              name="information-circle-outline"
              size={21}
              color={C.primary}
            />
            <Text style={s.noticeText}>
              화면 미리보기예요. 실제 초대 확인이나 모임 참여는
              처리되지 않아요.
            </Text>
          </View>
        )}

        {step === "input" && (
          <>
            <View style={s.hero}>
              <View style={s.largeIcon}>
                <Ionicons
                  name="link-outline"
                  size={36}
                  color={C.primary}
                />
              </View>
              <Text style={s.title}>친구의 약속에 함께해요</Text>
              <Text style={s.description}>
                전달받은 초대 링크나 코드를 입력해 주세요.
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.label}>초대 링크 또는 코드</Text>

              <TextInput
                accessibilityLabel="초대 링크 또는 코드"
                value={input}
                onChangeText={(value) => {
                  setInput(value);
                  setError("");
                }}
                placeholder="초대 링크 또는 코드 붙여넣기"
                placeholderTextColor={C.secondary}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={2048}
                returnKeyType="go"
                onSubmitEditing={checkInvitation}
                style={s.input}
              />

              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={checkInvitation}
                style={s.primaryButton}
              >
                <Text style={s.primaryText}>초대 확인하기</Text>
              </Pressable>
            </View>

            <View style={s.notice}>
              <Ionicons
                name="people-outline"
                size={22}
                color={C.primary}
              />
              <Text style={s.noticeText}>
                회원은 기존 이름으로, 비회원은 모임에서 사용할
                닉네임을 입력해 참여하는 흐름이에요.
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>참여 화면 미리보기</Text>
              <Text style={s.description}>
                초대 기능 연결 전에 회원·비회원 입력 화면과
                참여 완료 화면을 확인할 수 있어요.
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={openPreview}
                style={s.secondaryButton}
              >
                <Text style={s.secondaryText}>화면 미리보기</Text>
              </Pressable>
            </View>
          </>
        )}

        {step === "detail" && preview && (
          <>
            <View style={s.hero}>
              <View style={s.largeIcon}>
                <Ionicons
                  name="people-outline"
                  size={36}
                  color={C.primary}
                />
              </View>
              <Text style={s.title}>약속에 초대되었어요</Text>
              <Text style={s.description}>
                함께 날짜와 지역을 정하고 만날 장소를 골라요.
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.badge}>예시 모임</Text>
              <Text style={s.meetingTitle}>{DEMO_TITLE}</Text>
              <Text style={s.description}>
                초대 코드 · {DEMO_CODE}
              </Text>
              <Text style={s.description}>
                참여자 3명 · 예시 정보
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>참여 정보</Text>
              <Text style={s.description}>
                아래 선택은 화면 확인용이며 실제 로그인 상태를
                바꾸지 않아요.
              </Text>

              <View style={s.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: role === "member" }}
                  onPress={() => {
                    setRole("member");
                    setError("");
                  }}
                  style={[
                    s.roleButton,
                    role === "member" && s.roleSelected,
                  ]}
                >
                  <Text style={s.secondaryText}>회원 화면</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: role === "guest" }}
                  onPress={() => {
                    setRole("guest");
                    setError("");
                  }}
                  style={[
                    s.roleButton,
                    role === "guest" && s.roleSelected,
                  ]}
                >
                  <Text style={s.secondaryText}>비회원 화면</Text>
                </Pressable>
              </View>

              {role === "member" ? (
                <View style={s.identity}>
                  <Ionicons
                    name="person-circle-outline"
                    size={36}
                    color={C.primary}
                  />
                  <View style={s.flex}>
                    <Text style={s.name}>
                      {user?.name?.trim() || "테스트 회원"}
                    </Text>
                    <Text style={s.small}>
                      {user
                        ? "현재 계정의 이름을 표시하고 있어요."
                        : "미리보기용 회원 이름이에요."}
                    </Text>
                    {userLoading && (
                      <ActivityIndicator
                        size="small"
                        color={C.primary}
                      />
                    )}
                    {!userLoading && !!userError && (
                      <Text style={s.small}>
                        현재 계정은 확인하지 못했어요.
                        실제 로그인으로 처리하지 않아요.
                      </Text>
                    )}
                  </View>
                </View>
              ) : (
                <>
                  <Text style={s.label}>모임에서 사용할 닉네임</Text>
                  <TextInput
                    accessibilityLabel="참여 닉네임"
                    value={nickname}
                    onChangeText={(value) => {
                      setNickname(value);
                      setError("");
                    }}
                    placeholder="닉네임을 입력해 주세요"
                    placeholderTextColor={C.secondary}
                    maxLength={20}
                    autoCorrect={false}
                    style={s.input}
                  />
                  <Text style={s.small}>
                    1~20자 · 화면 미리보기용 입력 규칙
                  </Text>
                </>
              )}

              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={finishPreview}
                style={s.primaryButton}
              >
                <Text style={s.primaryText}>
                  참여 완료 화면 미리보기
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={goBack}
                style={s.secondaryButton}
              >
                <Text style={s.secondaryText}>초대 입력으로 돌아가기</Text>
              </Pressable>
            </View>
          </>
        )}

        {step === "complete" && preview && (
          <View style={s.hero}>
            <View style={s.successIcon}>
              <Ionicons name="checkmark" size={44} color={C.white} />
            </View>

            <Text style={s.title}>함께할 준비가 되었어요</Text>
            <Text style={s.description}>
              {completedName}님의 참여 완료 화면 예시예요.
            </Text>

            <View style={s.completeCard}>
              <Text style={s.meetingTitle}>{DEMO_TITLE}</Text>
              <Text style={s.description}>
                실제 참여 정보는 저장되지 않았어요.
                모임 관리 화면으로도 자동 이동하지 않아요.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => setStep("detail")}
              style={[s.secondaryButton, s.fullWidth]}
            >
              <Text style={s.secondaryText}>참여 정보 다시 보기</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setPreview(false);
                setStep("input");
                setError("");
              }}
              style={[s.primaryButton, s.fullWidth]}
            >
              <Text style={s.primaryText}>미리보기 종료</Text>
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
  headerTitle: { fontSize: 22, fontWeight: "700", color: C.primary },
  hero: { alignItems: "center", paddingVertical: 28 },
  largeIcon: {
    width: 80,
    height: 80,
    borderRadius: 26,
    backgroundColor: C.mint,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    lineHeight: 34,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  description: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 22,
    color: C.secondary,
  },
  small: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 19,
    color: C.secondary,
  },
  card: {
    marginBottom: 16,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  completeCard: {
    width: "100%",
    marginTop: 24,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  meetingTitle: {
    marginTop: 10,
    fontSize: 21,
    lineHeight: 30,
    fontWeight: "700",
    color: C.primary,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: C.mint,
    color: C.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  label: {
    marginTop: 10,
    marginBottom: 10,
    color: C.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.white,
    color: C.text,
    fontSize: 16,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    backgroundColor: C.mint,
    borderRadius: 14,
    marginBottom: 16,
  },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 21, color: C.primary },
  row: { flexDirection: "row", gap: 10, marginTop: 16 },
  roleButton: {
    flex: 1,
    paddingVertical: 13,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
  },
  roleSelected: { backgroundColor: C.mint, borderColor: C.primary },
  identity: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  flex: { flex: 1 },
  name: { color: C.text, fontSize: 17, fontWeight: "700" },
  primaryButton: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: C.primary,
  },
  primaryText: { color: C.white, fontSize: 15, fontWeight: "700" },
  secondaryButton: {
    marginTop: 12,
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: C.mint,
  },
  secondaryText: { color: C.primary, fontSize: 14, fontWeight: "700" },
  error: { marginTop: 12, color: C.error, fontSize: 13, lineHeight: 21 },
  fullWidth: { width: "100%" },
});