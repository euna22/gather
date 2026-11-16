import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useCurrentUser } from "@/hooks/use-current-user";

const BACKEND_URL = "http://localhost:8080";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, loading, error } = useCurrentUser();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  let displayName = user?.name?.trim() || "이름 미등록";

  if (loading) {
    displayName = "불러오는 중...";
  } else if (error) {
    displayName = "사용자 정보 조회 실패";
  }

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError(null);

    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (response.status !== 204) {
        throw new Error(`로그아웃 실패 (${response.status})`);
      }

      router.replace("/");
    } catch {
      setLogoutError("로그아웃하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoggingOut(false);
    }
  }

  function confirmWithdrawal() {
    Alert.alert("회원 탈퇴", "정말 탈퇴하시겠어요?", [
      { text: "취소", style: "cancel" },
      {
        text: "탈퇴",
        style: "destructive",
        onPress: () =>
          Alert.alert("회원 탈퇴", "탈퇴 기능은 연동 예정이에요."),
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedView style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={24} color="#124E46" />
          </Pressable>

          <ThemedText style={styles.title}>내 정보</ThemedText>
        </ThemedView>

        <ThemedView style={styles.profileCard}>
          <ThemedView style={styles.avatar}>
            <Ionicons name="person-outline" size={30} color="#124E46" />
          </ThemedView>

          <ThemedText style={styles.nickname}>{displayName}</ThemedText>

          {error && (
            <ThemedText style={styles.errorText}>{error}</ThemedText>
          )}

          <Pressable
            accessibilityRole="button"
            style={styles.editButton}
            onPress={() =>
              Alert.alert("프로필 수정", "수정 화면은 연결 예정이에요.")
            }
          >
            <ThemedText style={styles.editText}>프로필 수정</ThemedText>
          </Pressable>
        </ThemedView>

        <ThemedText style={styles.sectionTitle}>계정 관리</ThemedText>

        <ThemedView style={styles.accountCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
            disabled={loggingOut}
            style={[styles.accountRow, styles.divider]}
            onPress={handleLogout}
          >
            <ThemedText style={styles.accountText}>
              {loggingOut ? "로그아웃 중..." : "로그아웃"}
            </ThemedText>
            <Ionicons name="chevron-forward" size={18} color="#68756F" />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={styles.accountRow}
            onPress={confirmWithdrawal}
          >
            <ThemedText style={[styles.accountText, styles.withdrawText]}>
              회원 탈퇴
            </ThemedText>
            <Ionicons name="chevron-forward" size={18} color="#A43737" />
          </Pressable>
        </ThemedView>

        {logoutError && (
          <ThemedText accessibilityRole="alert" style={styles.errorText}>
            {logoutError}
          </ThemedText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0FAF6",
  },
  content: {
    padding: 20,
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
    color: "#124E46",
  },
  profileCard: {
    alignItems: "center",
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#D5E8E0",
    backgroundColor: "#FFFFFF",
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#DDF5ED",
  },
  nickname: {
    marginTop: 12,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: "#19221E",
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    color: "#A43737",
  },
  editButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#DDF5ED",
  },
  editText: {
    fontWeight: "700",
    color: "#124E46",
  },
  sectionTitle: {
    marginTop: 28,
    marginBottom: 10,
    fontSize: 17,
    fontWeight: "700",
    color: "#19221E",
  },
  accountCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D5E8E0",
    backgroundColor: "#FFFFFF",
  },
  accountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: "#D5E8E0",
  },
  accountText: {
    color: "#19221E",
  },
  withdrawText: {
    color: "#A43737",
  },
});