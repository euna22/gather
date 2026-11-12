import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Alert, Pressable, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondaryText: "#68756F",
};

export default function HomeScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container}>
      {/* 스크롤되는 화면 내용 */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 로고와 내 정보 버튼 */}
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
            onPress={() => Alert.alert("내 정보", "화면 연결 예정.")}
            style={styles.profileButton}
          >
            <Ionicons name="person-outline" size={24} color={COLORS.primary} />
          </Pressable>
        </ThemedView>

        {/* 인사말 */}
        <ThemedView style={styles.greetingSection}>
          <ThemedText style={styles.greeting}>
            안녕하세요, 지원님
          </ThemedText>

          <ThemedText style={styles.title}>
            오늘은 무엇을 할까요?
          </ThemedText>
        </ThemedView>

        {/* 주요 기능 카드 */}
        <ThemedView style={styles.featureRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert("관심 장소", "관심 장소 화면 연결 예정.")
            }
            style={styles.featureCard}
          >
            <ThemedView style={styles.iconBox}>
              <Ionicons name="storefront-outline" size={24} color={COLORS.primary} />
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
            onPress={() =>
              Alert.alert("약속 잡기", "약속 만들기 화면 연결 예정.")
            }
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

        {/* 진행 중인 약속 제목 */}
        <ThemedView style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>
            진행 중인 약속
          </ThemedText>

          <ThemedView style={styles.badge}>
            <ThemedText style={styles.badgeText}>
              0개
            </ThemedText>
          </ThemedView>
        </ThemedView>

        {/* 새 약속 만들기 */}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert("새 약속 만들기", "약속 만들기 화면 연결 예정.")
          }
          style={styles.createButton}
        >
          <Ionicons name="add" size={24} color={COLORS.white} />

          <ThemedText style={styles.createButtonText}>
            새 약속 만들기
          </ThemedText>
        </Pressable>
        {/* 초대 링크로 참여 */}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert("초대 링크로 참여", "초대 링크로 참여화면 연결 예정.")
          }
          style={styles.joinButton}
        >
          <Ionicons name="link" size={24} color={COLORS.text} />

          <ThemedText style={styles.joinButtonText}>
            초대 링크로 참여
          </ThemedText>
        </Pressable>
      </ScrollView>

      {/* 하단 메뉴 */}
      <ThemedView style={styles.bottomNav}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: true }}
          style={styles.navItem}
          onPress={() => Alert.alert("약속", "현재 화면.")}
        >
          <Ionicons name="home-outline" size={24} color={COLORS.primary} />
          <ThemedText style={styles.activeNavText}>약속</ThemedText>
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
          <ThemedText style={styles.navText}>관심 장소</ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={styles.navItem}
          onPress={() => Alert.alert("내 정보", "화면 연결 예정.")}
        >
          <Ionicons
            name="person-outline"
            size={24}
            color={COLORS.secondaryText}
          />
          <ThemedText style={styles.navText}>내 정보</ThemedText>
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

  // 상단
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

  // 인사말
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
  title: {
    marginTop: 6,
    fontSize: 26,
    lineHeight: 36,
    fontWeight: "700",
    color: COLORS.text,
  },

  // 기능 카드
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

  // 약속 목록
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
    fontWeight: "700",
    color: COLORS.text,
  },
  meetingCard: {
    padding: 18,
    marginBottom: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  meetingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
  },
  meetingTitle: {
    marginTop: 16,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  meetingDescription: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  smallText: {
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondaryText,
  },
  progressTrack: {
    height: 6,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: "#E8EFEB",
  },
  progressFill: {
    width: "50%",
    height: "100%",
    backgroundColor: COLORS.primary,
  },

  // 새 약속 버튼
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

  // 초대 링크로 참여 버튼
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

  // 하단 메뉴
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