import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
