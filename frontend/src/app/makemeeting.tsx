import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { createMeetingApi } from "@/api/meetings";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useCurrentUser } from "@/hooks/use-current-user";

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

export default function MakeMeeting() {
  const router = useRouter();

  const {
    user,
    loading: userLoading,
    error: userError,
  } = useCurrentUser();

  const [meetingName, setMeetingName] = useState("");
  const [nameError, setNameError] = useState("");
  const [creating, setCreating] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  const createDisabled =
    creating || userLoading || !user || Boolean(userError);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  async function handleCreateMeeting() {
    if (submittingRef.current) {
      return;
    }

    if (userLoading) {
      setNameError("로그인 정보를 확인하고 있어요.");
      return;
    }

    if (!user || userError) {
      setNameError(userError || "로그인 후 일정을 만들어 주세요.");
      return;
    }

    const title = meetingName.trim();

    if (!title) {
      setNameError("일정 이름을 입력해 주세요.");
      return;
    }

    if (title.length > 30) {
      setNameError("일정 이름은 30자 이하로 입력해 주세요.");
      return;
    }

    submittingRef.current = true;
    setCreating(true);
    setNameError("");

    try {
      const meeting = await createMeetingApi(title, user.userId);

      if (!mountedRef.current) {
        return;
      }

      router.replace({
        pathname: "/meetingmanage",
        params: {
          meetingId: meeting.id,
          title: meeting.title,
        },
      });
    } catch (error: unknown) {
      if (!mountedRef.current) {
        return;
      }

      setNameError(
        error instanceof Error
          ? error.message
          : "일정을 생성하지 못했어요.",
      );
    } finally {
      submittingRef.current = false;

      if (mountedRef.current) {
        setCreating(false);
      }
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ThemedView style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            accessibilityState={{ disabled: creating }}
            disabled={creating}
            onPress={goBack}
            style={styles.backButton}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <ThemedText style={styles.title}>새 일정 만들기</ThemedText>
        </ThemedView>

        <ThemedView style={styles.subtitleSection}>
          <ThemedView style={styles.calendar}>
            <Ionicons name="calendar" size={30} color={COLORS.primary} />
          </ThemedView>

          <ThemedText style={styles.subtitle}>
            어떤 일정을 만들까요?
          </ThemedText>
        </ThemedView>

        {userLoading && (
          <ThemedView style={styles.authStatus}>
            <ActivityIndicator color={COLORS.primary} />
            <ThemedText style={styles.inputHint}>
              로그인 정보를 확인하고 있어요.
            </ThemedText>
          </ThemedView>
        )}

        {!userLoading && (userError || !user) && (
          <ThemedText accessibilityRole="alert" style={styles.errorText}>
            {userError || "로그인 후 일정을 만들어 주세요."}
          </ThemedText>
        )}

        <ThemedText style={styles.sectionTitle}>일정 이름</ThemedText>

        <TextInput
          style={styles.nameInput}
          accessibilityLabel="일정 이름"
          placeholder="예: 주말에 놀기"
          placeholderTextColor={COLORS.secondaryText}
          value={meetingName}
          editable={!creating}
          onChangeText={(text) => {
            setMeetingName(text);
            setNameError("");
          }}
          maxLength={30}
        />

        <ThemedText style={styles.inputHint}>
          최대 30자까지 입력할 수 있어요.
        </ThemedText>

        {nameError !== "" && (
          <ThemedText accessibilityRole="alert" style={styles.errorText}>
            {nameError}
          </ThemedText>
        )}

        <ThemedText style={styles.selectInput}>선택 입력</ThemedText>

        <ThemedText style={styles.text}>
          이미 정해진 정보가 있나요?
        </ThemedText>

        <ThemedView style={styles.featureRow}>
          <Pressable
            accessibilityRole="button"
            disabled={creating}
            onPress={() =>
              Alert.alert("날짜·시간", "날짜·시간 화면 연결 예정")
            }
            style={styles.featureCard}
          >
            <ThemedView style={styles.iconBox}>
              <Ionicons name="calendar" size={24} color={COLORS.primary} />
            </ThemedView>

            <ThemedText style={styles.featureTitle}>날짜·시간</ThemedText>
            <ThemedText style={styles.featureDescription}>
              미정 · 나중에 입력 가능
            </ThemedText>

            <ThemedView style={styles.badge}>
              <ThemedText style={styles.badgeText}>미정</ThemedText>
            </ThemedView>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={creating}
            onPress={() =>
              Alert.alert("만남 지역", "만남 지역 화면 연결 예정")
            }
            style={styles.featureCard}
          >
            <ThemedView style={styles.iconBox}>
              <Ionicons name="map" size={24} color={COLORS.primary} />
            </ThemedView>

            <ThemedText style={styles.featureTitle}>만남 지역</ThemedText>
            <ThemedText style={styles.featureDescription}>
              미정 · 나중에 입력 가능
            </ThemedText>

            <ThemedView style={styles.badge}>
              <ThemedText style={styles.badgeText}>미정</ThemedText>
            </ThemedView>
          </Pressable>
        </ThemedView>

        <ThemedView style={styles.card}>
          <ThemedView style={styles.infoIcon}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={COLORS.primary}
            />
          </ThemedView>

          <ThemedText style={styles.infoText}>
            일정은 본인 1명으로 생성돼요. 초대와 조율 기능은 일정 관리에서
            필요할 때 선택합니다.
          </ThemedText>
        </ThemedView>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: createDisabled,
            busy: creating,
          }}
          disabled={createDisabled}
          onPress={handleCreateMeeting}
          style={[
            styles.createButton,
            createDisabled && styles.disabledButton,
          ]}
        >
          {creating ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Ionicons name="add" size={24} color={COLORS.white} />
          )}

          <ThemedText style={styles.createButtonText}>
            {creating
              ? "생성 중..."
              : userLoading
                ? "로그인 확인 중..."
                : "일정 생성하기"}
          </ThemedText>
        </Pressable>
      </ScrollView>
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
    paddingBottom: 32,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
    backgroundColor: "transparent",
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
  subtitleSection: {
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  calendar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.mint,
  },
  subtitle: {
    marginTop: 12,
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  authStatus: {
    alignItems: "center",
    gap: 8,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    marginTop: 28,
    marginBottom: 10,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  nameInput: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    fontSize: 16,
    color: COLORS.text,
  },
  inputHint: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.error,
  },
  selectInput: {
    marginTop: 28,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.primary,
  },
  text: {
    marginTop: 6,
    fontSize: 20,
    lineHeight: 28,
    color: COLORS.text,
  },
  featureRow: {
    paddingTop: 20,
    flexDirection: "row",
    gap: 12,
    backgroundColor: COLORS.background,
  },
  featureCard: {
    flex: 1,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  featureTitle: {
    marginTop: 18,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureDescription: {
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
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: "#D9EBE2",
  },
  infoIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D9EBE2",
  },
  infoText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "400",
    color: COLORS.primary,
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    marginTop: 20,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  disabledButton: {
    opacity: 0.6,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },
});