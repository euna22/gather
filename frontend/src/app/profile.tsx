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

import { removeToken } from "@/utils/token";
import { apiFetch } from "@/utils/api-client";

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

  const [action, setAction] = useState<"logout" | "withdraw" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cleanupPending, setCleanupPending] = useState(false);
  const actionLock = useRef(false);
  const serverDone = useRef(false);
  const confirmedAccount = useRef<number | undefined>(undefined);
  const withdrawing = action === "withdraw";
  const label = withdrawing ? "회원 탈퇴" : "로그아웃";
  const canWithdraw = !loading && !error && user?.userId != null;

  let displayName = user?.name?.trim() || "이름 미등록";

  if (loading) {
    displayName = "불러오는 중...";
  } else if (error) {
    displayName = "사용자 정보 조회 실패";
  }

  function goBack() {
    if (actionLock.current) return;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  function openConfirm(next: "logout" | "withdraw") {
    if (actionLock.current || serverDone.current) return;
    if (next === "withdraw" && !canWithdraw) return;

    confirmedAccount.current = user?.userId;
    setActionError(null);
    setAction(next);
  }

  function closeConfirm() {
    if (actionLock.current || serverDone.current) return;
    setAction(null);
    setActionError(null);
  }

  async function submitAction() {
    if (!action || actionLock.current) return;

    actionLock.current = true;
    setBusy(true);
    setActionError(null);

    try {
      if (!serverDone.current) {
        if (withdrawing && (!canWithdraw || confirmedAccount.current !== user?.userId)) {
          setActionError("취소한 뒤 로그인한 계정을 다시 확인해 주세요.");
          return;
        }

        const response = withdrawing
          ? await apiFetch("/api/users/me", { method: "DELETE" })
          : await apiFetch("/api/auth/logout", { method: "POST" });

        if (response.status !== 204) {
          const body = await response.json().catch(() => null);
          const reason = [body?.detail, body?.message].find(
            (value) => typeof value === "string" && value.trim() && value.length <= 300,
          );
          const fallback = response.status === 401
            ? "로그인 상태를 다시 확인해 주세요."
            : response.status === 403
              ? "요청을 처리할 권한이 없어요."
              : `${label} 완료를 확인하지 못했어요. (${response.status})`;
          setActionError(reason?.trim() || fallback);
          return;
        }

        serverDone.current = true;
        setCleanupPending(true);
      }

      // 서버에서 처리한 뒤에는 기기의 로그인 정보 정리만 재시도합니다.
      await removeToken();
      router.replace("/");
      setAction(null);
    } catch {
      setActionError(serverDone.current
        ? "기기의 로그인 정보를 정리하고 로그인 화면으로 이동하려면 다시 시도해 주세요."
        : "서버 응답을 받지 못했어요. 다시 요청하기 전에 계정 상태를 확인해 주세요.");
    } finally {
      actionLock.current = false;
      setBusy(false);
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
            disabled={busy}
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
              disabled: busy,
              busy: busy,
            }}
            disabled={busy}
            onPress={() => openConfirm("logout")}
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
                {busy && !withdrawing ? "로그아웃 중..." : "로그아웃"}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={COLORS.secondaryText}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="회원 탈퇴"
            accessibilityState={{ disabled: busy || !canWithdraw }}
            disabled={busy || !canWithdraw}
            onPress={() => openConfirm("withdraw")}
            style={({ pressed }) => [
              styles.accountRow,
              !canWithdraw && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.accountLabel}>
              <Ionicons name="person-remove-outline" size={21} color={COLORS.error} />
              <Text style={[styles.accountText, { color: COLORS.error }]}>회원 탈퇴</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.secondaryText} />
          </Pressable>
        </View>
      </ScrollView>

      {/* 웹과 앱에서 공통으로 사용하는 계정 작업 확인창 */}
      <Modal
        visible={action !== null}
        transparent
        animationType="fade"
        onRequestClose={closeConfirm}
      >
        <View style={styles.modalOverlay}>
          <View
            style={styles.modalCard}
            accessibilityViewIsModal
          >
            <View style={styles.modalIcon}>
              <Ionicons
                name={withdrawing ? "person-remove-outline" : "log-out-outline"}
                size={28}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.modalTitle}>
              {cleanupPending ? `${label} 완료` : withdrawing ? "Gather에서 탈퇴하시겠어요?" : "로그아웃하시겠어요?"}
            </Text>

            <Text style={styles.modalDescription}>
              {cleanupPending ? "서버 처리가 완료됐어요." : withdrawing
                ? `${displayName}님의 Gather 계정이 삭제됩니다. 계속하시겠어요?`
                : "다시 이용하려면 로그인해 주세요."}
            </Text>

            {!!actionError && (
              <Text
                accessibilityRole="alert"
                style={styles.errorText}
              >
                {actionError}
              </Text>
            )}

            <View style={styles.modalActions}>
              {!cleanupPending && (<Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy }}
                disabled={busy}
                onPress={closeConfirm}
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.cancelButton,
                  busy && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.cancelButtonText}>취소</Text>
              </Pressable>)}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={cleanupPending ? "다시 시도" : `${label} 확인`}
                accessibilityState={{
                  disabled: busy,
                  busy: busy,
                }}
                disabled={busy}
                onPress={() => void submitAction()}
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.confirmButton,
                  withdrawing && { backgroundColor: COLORS.error },
                  busy && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {busy && (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.white}
                  />
                )}

                <Text style={styles.confirmButtonText}>
                  {busy ? "처리 중..." : cleanupPending ? "다시 시도" : label}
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
  // 계정 작업 확인창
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