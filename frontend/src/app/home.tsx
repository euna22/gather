import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useMyMeetings } from "@/hooks/use-my-meetings";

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

export default function HomeScreen() {
  const router = useRouter();
  const { user, loading, error } = useCurrentUser();

  const {
    meetings,
    loading: meetingsLoading,
    error: meetingsError,
    reload,
  } = useMyMeetings();

  const userName = user?.name?.trim();

  let greeting = "안녕하세요";

  if (loading) {
    greeting = "사용자 정보를 불러오는 중이에요.";
  } else if (userName) {
    greeting = `안녕하세요, ${userName}님`;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ThemedView style={styles.header}>
          <ThemedView style={styles.brand}>
            <Image
              source={require("@/assets/images/gather_logo.png")}
              style={styles.logo}
              contentFit="contain"
            />

            <ThemedText style={styles.brandName}>
              Gather
            </ThemedText>
          </ThemedView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="내 정보"
            onPress={() => router.push("/profile")}
            style={styles.profileButton}
          >
            <Ionicons
              name="person-outline"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>
        </ThemedView>

        <ThemedView style={styles.greetingSection}>
          <ThemedText style={styles.greeting}>
            {greeting}
          </ThemedText>

          {error && (
            <ThemedText style={styles.errorText}>
              {error}
            </ThemedText>
          )}

          <ThemedText style={styles.title}>
            오늘은 무엇을 할까요?
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.featureRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert("관심 장소", "관심 장소 화면 연결 예정.")
            }
            style={styles.featureCard}
          >
            <ThemedView style={styles.iconBox}>
              <Ionicons
                name="storefront-outline"
                size={24}
                color={COLORS.primary}
              />
            </ThemedView>

            <ThemedText style={styles.featureTitle}>
              관심 장소
            </ThemedText>

            <ThemedText style={styles.featureDescription}>
              저장한 장소를 검색하고 관리해요.
            </ThemedText>

            <ThemedView style={styles.badge}>
              <ThemedText style={styles.badgeText}>
                독립적으로 사용 가능
              </ThemedText>
            </ThemedView>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/makemeeting")}
            style={styles.featureCard}
          >
            <ThemedView style={styles.iconBox}>
              <Ionicons
                name="people-outline"
                size={24}
                color={COLORS.primary}
              />
            </ThemedView>

            <ThemedText style={styles.featureTitle}>
              약속 잡기
            </ThemedText>

            <ThemedText style={styles.featureDescription}>
              친구들과 일정과 만남 지역을 정해요.
            </ThemedText>

            <ThemedView style={styles.badge}>
              <ThemedText style={styles.badgeText}>
                관심 장소 없이도 가능
              </ThemedText>
            </ThemedView>
          </Pressable>
        </ThemedView>

        <ThemedView style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>
            진행 중인 약속
          </ThemedText>

          <ThemedView style={styles.badge}>
            <ThemedText style={styles.badgeText}>
              {meetingsLoading || meetingsError
                ? "—"
                : `${meetings.length}개`}
            </ThemedText>
          </ThemedView>
        </ThemedView>

        {meetingsLoading && (
          <ThemedView style={styles.statusCard}>
            <ActivityIndicator color={COLORS.primary} />

            <ThemedText style={styles.statusText}>
              모임 목록을 불러오는 중이에요.
            </ThemedText>
          </ThemedView>
        )}

        {!meetingsLoading && meetingsError && (
          <ThemedView style={styles.statusCard}>
            <ThemedText
              accessibilityRole="alert"
              style={styles.errorText}
            >
              {meetingsError}
            </ThemedText>

            <Pressable
              accessibilityRole="button"
              onPress={reload}
              style={styles.retryButton}
            >
              <ThemedText style={styles.retryText}>
                다시 불러오기
              </ThemedText>
            </Pressable>
          </ThemedView>
        )}

        {!meetingsLoading &&
          !meetingsError &&
          meetings.length === 0 && (
            <ThemedView style={styles.statusCard}>
              <ThemedText style={styles.statusText}>
                아직 참여한 모임이 없어요.
              </ThemedText>

              <ThemedText style={styles.statusText}>
                새 약속을 만들어 보세요.
              </ThemedText>
            </ThemedView>
          )}

        {!meetingsLoading &&
          !meetingsError &&
          meetings.map((meeting) => (
            <Pressable
              key={meeting.id}
              accessibilityRole="button"
              accessibilityLabel={`${meeting.title} 일정 관리 열기`}
              onPress={() =>
                router.push({
                  pathname: "/meetingmanage",
                  params: {
                    meetingId: meeting.id,
                    title: meeting.title,
                  },
                })
              }
              style={styles.meetingCard}
            >
              <ThemedView style={styles.iconBox}>
                <Ionicons
                  name="calendar-outline"
                  size={24}
                  color={COLORS.primary}
                />
              </ThemedView>

              <ThemedView style={styles.meetingCardBody}>
                <ThemedText style={styles.meetingCardTitle}>
                  {meeting.title}
                </ThemedText>

                <ThemedText style={styles.meetingCardDescription}>
                  참여자 {meeting.participantCount}명
                </ThemedText>
              </ThemedView>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={COLORS.primary}
              />
            </Pressable>
          ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/makemeeting")}
          style={styles.createButton}
        >
          <Ionicons name="add" size={24} color={COLORS.white} />

          <ThemedText style={styles.createButtonText}>
            새 약속 만들기
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              "초대 링크로 참여",
              "초대 링크로 참여 화면 연결 예정.",
            )
          }
          style={styles.joinButton}
        >
          <Ionicons name="link" size={24} color={COLORS.text} />

          <ThemedText style={styles.joinButtonText}>
            초대 링크로 참여
          </ThemedText>
        </Pressable>
      </ScrollView>

      <ThemedView style={styles.bottomNav}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: true }}
          style={styles.navItem}
          onPress={() => Alert.alert("약속", "현재 화면.")}
        >
          <Ionicons
            name="home-outline"
            size={24}
            color={COLORS.primary}
          />

          <ThemedText style={styles.activeNavText}>
            약속
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={styles.navItem}
          onPress={() => Alert.alert("관심 장소", "화면 연결 예정.")}
        >
          <Ionicons
            name="storefront-outline"
            size={24}
            color={COLORS.secondaryText}
          />

          <ThemedText style={styles.navText}>
            관심 장소
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={styles.navItem}
          onPress={() => router.push("/profile")}
        >
          <Ionicons
            name="person-outline"
            size={24}
            color={COLORS.secondaryText}
          />

          <ThemedText style={styles.navText}>
            내 정보
          </ThemedText>
        </Pressable>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.background,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.background,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  brandName: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },
  profileButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  greetingSection: {
    marginTop: 30,
    marginBottom: 22,
    backgroundColor: COLORS.background,
  },
  greeting: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.primary,
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.error,
  },
  title: {
    marginTop: 6,
    fontSize: 26,
    lineHeight: 36,
    fontWeight: "700",
    color: COLORS.text,
  },
  featureRow: {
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
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 30,
    marginBottom: 14,
    backgroundColor: COLORS.background,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 28,
    color: COLORS.text,
  },
  statusCard: {
    alignItems: "center",
    gap: 8,
    padding: 20,
    marginBottom: 12,
    borderRadius: 20,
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
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  retryText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.primary,
  },
  meetingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  meetingCardBody: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.white,
  },
  meetingCardTitle: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: COLORS.text,
  },
  meetingCardDescription: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },
  joinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 10,
    backgroundColor: COLORS.white,
  },
  joinButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  bottomNav: {
    flexDirection: "row",
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 48,
  },
  navText: {
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.secondaryText,
  },
  activeNavText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },
});