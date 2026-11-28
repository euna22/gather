import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  disabledBackground: "#EDF2EF",
  disabledText: "#77857D",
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

  const greeting = loading
    ? "안녕하세요"
    : userName
      ? `안녕하세요, ${userName}님`
      : "안녕하세요";

  function openSavedPlaces() {
    router.push("/savedplaces");
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 로고와 내 정보 */}
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image
              source={require("@/assets/images/gather_logo.png")}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Gather 로고"
            />

            <Text style={styles.brandName}>Gather</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="내 정보 열기"
            onPress={() => router.push("/profile")}
            style={({ pressed }) => [
              styles.profileButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="person-outline"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>
        </View>

        {/* 인사말 */}
        <View style={styles.greetingSection}>
          <Text style={styles.greeting}>{greeting}</Text>

          <Text style={styles.title}>오늘은 무엇을 할까요?</Text>

          {!!error && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          )}
        </View>

        {/* 주요 기능 */}
        <View style={styles.featureRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="관심 장소 열기"
            onPress={openSavedPlaces}
            style={({ pressed }) => [
              styles.featureCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.featureTopRow}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="storefront-outline"
                  size={22}
                  color={COLORS.primary}
                />
              </View>

              <Ionicons
                name="arrow-forward"
                size={20}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.featureTitle}>관심 장소</Text>

            <Text style={styles.featureDescription}>
              가고 싶은 장소를{"\n"}모아 관리해요.
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="새 약속 만들기"
            onPress={() => router.push("/makemeeting")}
            style={({ pressed }) => [
              styles.featureCard,
              styles.createFeatureCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.featureTopRow}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="add"
                  size={24}
                  color={COLORS.primary}
                />
              </View>

              <Ionicons
                name="arrow-forward"
                size={20}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.featureTitle}>새 약속 만들기</Text>

            <Text style={styles.featureDescription}>
              친구들과 날짜와{"\n"}만날 지역을 정해요.
            </Text>
          </Pressable>
        </View>

        {/* 초대 참여 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="초대 링크 또는 코드로 참여하기"
          onPress={() => router.push("/joinmeeting")}
          style={({ pressed }) => [
            styles.inviteCard,
            {
              backgroundColor: COLORS.white,
              borderColor: COLORS.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <View
            style={[
              styles.inviteIcon,
              { backgroundColor: COLORS.mint },
            ]}
          >
            <Ionicons
              name="link-outline"
              size={21}
              color={COLORS.primary}
            />
          </View>

          <View style={styles.inviteBody}>
            <Text
              style={[
                styles.inviteTitle,
                { color: COLORS.primary },
              ]}
            >
              초대 링크로 참여
            </Text>
            <Text style={styles.inviteDescription}>
              전달받은 링크나 코드를 입력해요.
            </Text>
          </View>

          <Ionicons
            name="arrow-forward"
            size={22}
            color={COLORS.primary}
          />
        </Pressable>

        {/* 진행 중인 약속 */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>진행 중인 약속</Text>

            {!meetingsLoading && !meetingsError && (
              <View style={styles.countBadge}>
                <Text style={styles.countText}>
                  {meetings.length}
                </Text>
              </View>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="약속 목록 새로고침"
            accessibilityState={{ disabled: meetingsLoading }}
            disabled={meetingsLoading}
            onPress={reload}
            style={({ pressed }) => [
              styles.refreshButton,
              meetingsLoading && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={COLORS.primary}
            />
          </Pressable>
        </View>

        {meetingsLoading && (
          <View style={styles.statusCard}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.statusText}>
              약속 목록을 불러오는 중이에요.
            </Text>
          </View>
        )}

        {!meetingsLoading && !!meetingsError && (
          <View style={styles.statusCard}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={COLORS.error}
            />

            <Text style={styles.statusTitle}>
              약속 목록을 불러오지 못했어요.
            </Text>

            <Text
              accessibilityRole="alert"
              style={[styles.statusText, styles.statusErrorText]}
            >
              {meetingsError}
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={reload}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryText}>다시 불러오기</Text>
            </Pressable>
          </View>
        )}

        {!meetingsLoading &&
          !meetingsError &&
          meetings.length === 0 && (
            <View style={styles.statusCard}>
              <View style={styles.emptyIconBox}>
                <Ionicons
                  name="calendar-outline"
                  size={28}
                  color={COLORS.primary}
                />
              </View>

              <Text style={styles.statusTitle}>
                아직 참여한 약속이 없어요.
              </Text>

              <Text style={styles.statusText}>
                위의 ‘새 약속 만들기’에서{"\n"}
                첫 약속을 만들어 보세요.
              </Text>
            </View>
          )}

        {!meetingsLoading &&
          !meetingsError &&
          meetings.map((meeting) => {
            const hasParticipantCount =
              typeof meeting.participantCount === "number" &&
              Number.isInteger(meeting.participantCount) &&
              meeting.participantCount > 0;

            return (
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
                style={({ pressed }) => [
                  styles.meetingCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.iconBox}>
                  <Ionicons
                    name="calendar-outline"
                    size={23}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.meetingCardBody}>
                  <Text
                    numberOfLines={2}
                    style={styles.meetingCardTitle}
                  >
                    {meeting.title}
                  </Text>

                  <Text style={styles.meetingCardDescription}>
                    {hasParticipantCount
                      ? `참여자 ${meeting.participantCount}명`
                      : "일정과 만남 지역을 확인해요."}
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={COLORS.primary}
                />
              </Pressable>
            );
          })}
      </ScrollView>

      {/* 하단 메뉴 */}
      <View style={styles.bottomNav}>
        <View style={styles.bottomNavContent}>
          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="홈"
            accessibilityState={{ selected: true }}
            onPress={() => router.replace("/home")}
            style={({ pressed }) => [
              styles.navItem,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="home" size={22} color={COLORS.primary} />
            <Text style={styles.activeNavText}>홈</Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="관심 장소"
            accessibilityState={{ selected: false }}
            onPress={openSavedPlaces}
            style={({ pressed }) => [
              styles.navItem,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="storefront-outline"
              size={22}
              color={COLORS.secondaryText}
            />
            <Text style={styles.navText}>관심 장소</Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="내 정보"
            accessibilityState={{ selected: false }}
            onPress={() => router.push("/profile")}
            style={({ pressed }) => [
              styles.navItem,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="person-outline"
              size={22}
              color={COLORS.secondaryText}
            />
            <Text style={styles.navText}>내 정보</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
  },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.4 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 11,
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
    borderRadius: 22,
  },

  greetingSection: {
    marginTop: 24,
    marginBottom: 18,
  },
  greeting: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: COLORS.primary,
  },
  title: {
    marginTop: 5,
    fontSize: 25,
    lineHeight: 35,
    fontWeight: "700",
    color: COLORS.text,
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.error,
  },

  featureRow: {
    flexDirection: "row",
    gap: 12,
  },
  featureCard: {
    flex: 1,
    minWidth: 0,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  createFeatureCard: {
    borderColor: COLORS.border,
  },
  featureTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  featureTitle: {
    marginTop: 12,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: COLORS.primary,
  },
  featureDescription: {
    marginTop: 5,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  pendingBadge: {
    alignSelf: "center",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: COLORS.disabledBackground,
  },
  pendingBadgeText: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: "600",
    color: COLORS.disabledText,
  },

  inviteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: "#F7FAF8",
  },
  inviteIcon: {
    width: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  inviteBody: {
    flex: 1,
    minWidth: 0,
  },
  inviteTitle: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.secondaryText,
  },
  inviteDescription: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondaryText,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  countBadge: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  countText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  refreshButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },

  statusCard: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 26,
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    marginBottom: 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: COLORS.mint,
  },
  statusTitle: {
    fontSize: 15,
    lineHeight: 23,
    fontWeight: "600",
    color: COLORS.text,
    textAlign: "center",
  },
  statusText: {
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
    textAlign: "center",
  },
  statusErrorText: {
    color: COLORS.error,
  },
  retryButton: {
    minHeight: 44,
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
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
    marginBottom: 10,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  meetingCardBody: {
    flex: 1,
    minWidth: 0,
  },
  meetingCardTitle: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    color: COLORS.text,
  },
  meetingCardDescription: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },

  bottomNav: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  bottomNavContent: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    flexDirection: "row",
    paddingTop: 8,
    paddingBottom: 6,
  },
  navItem: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  navText: {
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.secondaryText,
    textAlign: "center",
  },
  activeNavText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: COLORS.primary,
    textAlign: "center",
  },
});