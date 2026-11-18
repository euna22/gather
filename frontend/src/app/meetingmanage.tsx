import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ComponentProps } from "react";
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

type IconName = ComponentProps<typeof Ionicons>["name"];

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

const features: {
  title: string;
  description: string;
  icon: IconName;
  status: string;
  action?: "region";
}[] = [
  {
    title: "날짜·시간 조율",
    description: "날짜와 시간을 직접 정하거나 참여자와 조율해요.",
    icon: "calendar-outline",
    status: "미시작",
  },
  {
    title: "만남 지역 관리",
    description: "만남 지역을 직접 등록하거나 추천받아요.",
    icon: "map-outline",
    status: "미정",
    action: "region",
  },
  {
    title: "지역 투표",
    description: "등록된 만남 지역 후보에 투표해요.",
    icon: "checkmark-outline",
    status: "미시작",
  },
  {
    title: "관심 장소·일정 구성",
    description: "가고 싶은 장소를 모아 일정을 구성해요.",
    icon: "storefront-outline",
    status: "정보 필요",
  },
];

export default function MeetingManageScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const { meeting, loading, error, reload } = useMeeting(meetingId);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  function openRegion() {
    if (!meeting) {
      return;
    }

    router.push({
      pathname: "/meetingregion",
      params: {
        meetingId: meeting.id,
        title: meeting.title,
      },
    });
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            onPress={goBack}
            style={styles.backButton}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <Text style={styles.title}>일정 관리</Text>
        </View>

        {loading && (
          <View style={styles.statusCard}>
            <ActivityIndicator color={COLORS.primary} />

            <Text style={styles.statusText}>
              일정을 불러오는 중이에요.
            </Text>
          </View>
        )}

        {!loading && (error || !meeting) && (
          <View style={styles.statusCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error || "일정을 찾을 수 없어요."}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={reload}
              style={styles.retryButton}
            >
              <Text style={styles.actionText}>
                다시 불러오기
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/home")}
              style={styles.homeButton}
            >
              <Text style={styles.actionText}>
                홈으로 돌아가기
              </Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && meeting && (
          <>
            <View style={styles.meetingSection}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {meeting.participantCount === 1
                    ? "개인 일정"
                    : "모임 일정"}
                </Text>
              </View>

              <Text style={styles.meetingTitle}>
                {meeting.title}
              </Text>

              <Text style={styles.participantText}>
                참여자 {meeting.participantCount}명
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={[styles.summaryRow, styles.divider]}>
                <IconBox name="calendar-outline" />

                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>
                    날짜·시간 미정
                  </Text>

                  <Text style={styles.summaryDescription}>
                    직접 지정하거나 참여자와 조율
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={openRegion}
                style={styles.summaryRow}
              >
                <IconBox name="map-outline" />

                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>
                    만남 지역 미정
                  </Text>

                  <Text style={styles.summaryDescription}>
                    직접 등록 또는 추천 사용
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.primary}
                />
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>
              순서 없이 선택
            </Text>

            <Text style={styles.sectionTitle}>
              필요한 기능을 이용하세요
            </Text>

            {[features.slice(0, 2), features.slice(2)].map((row) => (
              <View key={row[0].title} style={styles.featureRow}>
                {row.map((feature) => {
                  const enabled = feature.action === "region";

                  return (
                    <Pressable
                      key={feature.title}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !enabled }}
                      disabled={!enabled}
                      onPress={openRegion}
                      style={styles.featureCard}
                    >
                      <IconBox name={feature.icon} />

                      <Text style={styles.featureTitle}>
                        {feature.title}
                      </Text>

                      <Text style={styles.featureDescription}>
                        {feature.description}
                      </Text>

                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {feature.status}
                        </Text>
                      </View>

                      <View style={styles.cardFooter}>
                        <Text
                          style={
                            enabled
                              ? styles.actionText
                              : styles.pendingText
                          }
                        >
                          {enabled ? "후보 관리" : "준비 중"}
                        </Text>

                        {enabled && (
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={COLORS.primary}
                          />
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function IconBox({ name }: { name: IconName }) {
  return (
    <View style={styles.iconBox}>
      <Ionicons name={name} size={24} color={COLORS.primary} />
    </View>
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
  statusCard: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
    textAlign: "center",
  },
  errorText: {
    fontSize: 13,
    lineHeight: 21,
    color: COLORS.error,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  homeButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  meetingSection: {
    marginTop: 8,
    marginBottom: 20,
  },
  meetingTitle: {
    marginTop: 12,
    fontSize: 26,
    lineHeight: 36,
    fontWeight: "700",
    color: COLORS.text,
  },
  participantText: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  summaryCard: {
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  summaryText: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: COLORS.text,
  },
  summaryDescription: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  sectionLabel: {
    marginTop: 28,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    color: COLORS.primary,
  },
  sectionTitle: {
    marginTop: 6,
    marginBottom: 20,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  featureCard: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  featureTitle: {
    marginTop: 18,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureDescription: {
    flex: 1,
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
  cardFooter: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actionText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  pendingText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
});