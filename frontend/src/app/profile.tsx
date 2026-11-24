import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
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

import { useCurrentUser } from "@/hooks/use-current-user";

const BACKEND_URL = "http://localhost:8080";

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

export default function ProfileScreen() {
  const router = useRouter();
  const { user, loading, error } = useCurrentUser();

  const [logoutConfirmVisible, setLogoutConfirmVisible] =
    useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  // 연속 클릭으로 같은 요청이 중복 전송되는 것을 방지
  const logoutLock = useRef(false);

  let displayName = user?.name?.trim() || "이름 미등록";

  if (loading) {
    displayName = "불러오는 중...";
  } else if (error) {
    displayName = "사용자 정보 조회 실패";
  }

  function goBack() {
    if (logoutLock.current) return;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  function openLogoutConfirm() {
    if (logoutLock.current) return;

    setLogoutError(null);
    setLogoutConfirmVisible(true);
  }

  function closeLogoutConfirm() {
    if (logoutLock.current) return;

    setLogoutConfirmVisible(false);
    setLogoutError(null);
  }

  async function handleLogout() {
    if (logoutLock.current) return;

    logoutLock.current = true;
    setLoggingOut(true);
    setLogoutError(null);

    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      // 기존 로그아웃 API의 성공 응답 기준 유지
      if (response.status !== 204) {
        throw new Error(`로그아웃 실패 (${response.status})`);
      }

      setLogoutConfirmVisible(false);
      router.replace("/");
    } catch {
      setLogoutError("로그아웃하지 못했어요. 다시 시도해 주세요.");
    } finally {
      logoutLock.current = false;
      setLoggingOut(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 화면 제목 */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            disabled={loggingOut}
            onPress={goBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <Text style={styles.title}>내 정보</Text>
        </View>

        {/* 프로필 정보 */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons
              name="person-outline"
              size={30}
              color={COLORS.primary}
            />
          </View>

          <Text style={styles.nickname}>{displayName}</Text>

          {!!error && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          )}
        </View>

        {/* 계정 관리 */}
        <Text style={styles.sectionTitle}>계정 관리</Text>

        <View style={styles.accountCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="로그아웃"
            accessibilityState={{
              disabled: loggingOut,
              busy: loggingOut,
            }}
            disabled={loggingOut}
            onPress={openLogoutConfirm}
            style={({ pressed }) => [
              styles.accountRow,
              styles.divider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.accountLabel}>
              <Ionicons
                name="log-out-outline"
                size={21}
                color={COLORS.text}
              />

              <Text style={styles.accountText}>
                {loggingOut ? "로그아웃 중..." : "로그아웃"}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.secondaryText}
            />
          </Pressable>

          {/* 회원 탈퇴 API 연결 전까지 비활성화 */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="회원 탈퇴, 준비 중"
            accessibilityState={{ disabled: true }}
            disabled
            style={styles.accountRow}
          >
            <View style={styles.accountLabel}>
              <Ionicons
                name="person-remove-outline"
                size={21}
                color={COLORS.secondaryText}
              />

              <Text
                style={[styles.accountText, styles.pendingText]}
              >
                회원 탈퇴
              </Text>
            </View>

            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>준비 중</Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* 웹과 앱에서 공통으로 사용하는 로그아웃 확인창 */}
      <Modal
        visible={logoutConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={closeLogoutConfirm}
      >
        <View style={styles.modalOverlay}>
          <View
            style={styles.modalCard}
            accessibilityViewIsModal
          >
            <View style={styles.modalIcon}>
              <Ionicons
                name="log-out-outline"
                size={28}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.modalTitle}>
              로그아웃하시겠어요?
            </Text>

            <Text style={styles.modalDescription}>
              다시 이용하려면 로그인해 주세요.
            </Text>

            {!!logoutError && (
              <Text
                accessibilityRole="alert"
                style={styles.errorText}
              >
                {logoutError}
              </Text>
            )}

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: loggingOut }}
                disabled={loggingOut}
                onPress={closeLogoutConfirm}
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.cancelButton,
                  loggingOut && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.cancelButtonText}>취소</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="로그아웃 확인"
                accessibilityState={{
                  disabled: loggingOut,
                  busy: loggingOut,
                }}
                disabled={loggingOut}
                onPress={() => void handleLogout()}
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.confirmButton,
                  loggingOut && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {loggingOut && (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.white}
                  />
                )}

                <Text style={styles.confirmButtonText}>
                  {loggingOut ? "처리 중..." : "로그아웃"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // 전체 화면
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 32,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.5,
  },

  // 제목
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 22,
  },
  title: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },

  // 프로필
  profileCard: {
    alignItems: "center",
    padding: 28,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.mint,
  },
  nickname: {
    marginTop: 12,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  errorText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    color: COLORS.error,
  },

  // 계정 관리
  sectionTitle: {
    marginTop: 28,
    marginBottom: 10,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: COLORS.text,
  },
  accountCard: {
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  accountRow: {
    minHeight: 60,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  accountLabel: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  accountText: {
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pendingText: {
    color: COLORS.secondaryText,
  },
  pendingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: "#EDF2EF",
  },
  pendingBadgeText: {
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.secondaryText,
  },

  // 로그아웃 확인창
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    padding: 24,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  modalIcon: {
    width: 56,
    height: 56,
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
    backgroundColor: COLORS.mint,
  },
  modalTitle: {
    marginTop: 16,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.text,
  },
  modalDescription: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    color: COLORS.secondaryText,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 24,
  },
  modalButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 12,
  },
  cancelButton: {
    backgroundColor: "#EDF2EF",
  },
  cancelButtonText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: COLORS.text,
  },
  confirmButton: {
    backgroundColor: COLORS.primary,
  },
  confirmButtonText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: COLORS.white,
  },
});