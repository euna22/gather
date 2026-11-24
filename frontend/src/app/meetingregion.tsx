import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// 기존 화면과 공통으로 사용하는 색상
const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  secondaryText: "#68756F",
};

export default function MeetingRegionScreen() {
  const router = useRouter();

  // 이전 화면에서 전달받은 일정 이름
  const { title, meetingId } = useLocalSearchParams<{
    title?: string;
    meetingId?: string;
  }>();

  const meetingTitle = title?.trim() || "새 일정";

  // 직접 등록할 지역의 검색어
  const [regionQuery, setRegionQuery] = useState("");

  // 일정 관리 화면으로 돌아가기
  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace({
      pathname: "/meetingmanage",
      params: {
        title: meetingTitle,
        meetingId: meetingId,
      },
    });
  }

  // 지역 검색: 검색 API 연결 전 안내
  function searchRegion() {
    if (!regionQuery.trim()) {
      Alert.alert("지역 검색", "검색할 지역 이름을 입력해 주세요.");
      return;
    }

    Alert.alert("지역 검색", "지역 검색 기능 연결 예정입니다.");
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 뒤로 가기와 화면 제목 */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 관리로 돌아가기"
            onPress={goBack}
            style={styles.backButton}
          >
            <View style={styles.chevron} />
          </Pressable>

          <Text style={styles.headerTitle}>만남 지역 관리</Text>
        </View>

        <Text style={styles.meetingTitle}>{meetingTitle}</Text>

        {/* 원하는 지역 직접 등록 */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>방식 1 · 출발지 입력 없이</Text>
          <Text style={styles.sectionTitle}>원하는 지역 직접 등록</Text>

          <View style={styles.searchBox}>
            <TextInput
              accessibilityLabel="지역 이름 검색"
              style={styles.searchInput}
              placeholder="지역이나 역 이름 검색"
              placeholderTextColor={COLORS.secondaryText}
              value={regionQuery}
              onChangeText={setRegionQuery}
              returnKeyType="search"
              onSubmitEditing={searchRegion}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="지역 검색"
              onPress={searchRegion}
              style={styles.searchButton}
            >
              <Text style={styles.searchButtonText}>검색</Text>
            </Pressable>
          </View>

          <Text style={styles.inputHint}>
            검색 결과에서 원하는 지역을 후보로 추가해요.
          </Text>
        </View>

        {/* 지역 후보 목록: 현재는 후보가 없는 초기 상태 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.candidateTitle}>지역 후보</Text>

            <View style={styles.badge}>
              <Text style={styles.badgeText}>0개</Text>
            </View>
          </View>

          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              아직 등록된 지역 후보가 없어요.
            </Text>
            <Text style={styles.emptyDescription}>
              원하는 지역을 검색하거나 아래에서 추천받아 보세요.
            </Text>
          </View>
        </View>

        {/* 출발지와 선호도를 활용한 지역 추천 */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>방식 2 · 선택 사항</Text>
          <Text style={styles.sectionTitle}>이동 조건으로 추천받기</Text>

          <View style={styles.recommendationCard}>
            <View style={styles.recommendationHeader}>
              <View style={styles.iconBox}>
                <Text style={styles.recommendationIcon}>✦</Text>
              </View>

              <Text style={styles.cardTitle}>참여자에게 맞는 지역 추천</Text>
            </View>

            <Text style={styles.description}>
              추천을 이용할 때 출발지와 이동 선호도를 입력해요.
              참여자들의 이동 시간, 환승 횟수, 교통비를 비교해요.
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                  router.push({
                    pathname: "/recommendtest",
                    params: {
                      meetingId: meetingId,
                    },
                  })
              }
              style={styles.recommendButton}
            >
            <Text style={styles.recommendButtonText}>추천 시작</Text>
            <Text style={styles.forwardArrow}>›</Text>
            </Pressable>
          </View>
        </View>

        {/* 등록한 지역 후보로 투표 설정 */}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert("지역 투표", "지역 투표 설정 화면 연결 예정입니다.")
          }
          style={styles.voteButton}
        >
          <Text style={styles.voteButtonText}>등록 후보로 투표 설정</Text>
        </Pressable>

        {/* 일정 관리 화면으로 복귀 */}
        <Pressable
          accessibilityRole="button"
          onPress={goBack}
          style={styles.returnButton}
        >
          <Text style={styles.returnButtonText}>일정 관리로 돌아가기</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // 화면 배경과 콘텐츠 영역
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 32,
  },

  // 뒤로 가기와 화면 제목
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
  chevron: {
    width: 10,
    height: 10,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: COLORS.primary,
    transform: [{ rotate: "45deg" }],
  },
  headerTitle: {
    flex: 1,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },
  meetingTitle: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },

  // 각 기능 영역의 제목과 간격
  section: {
    marginTop: 28,
  },
  sectionLabel: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.primary,
  },
  sectionTitle: {
    marginTop: 6,
    marginBottom: 16,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },

  // 지역 검색 입력창
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingVertical: 8,
    fontSize: 15,
    color: COLORS.text,
  },
  searchButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: COLORS.mint,
  },
  searchButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  inputHint: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },

  // 지역 후보 제목과 개수
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  candidateTitle: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  badge: {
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

  // 지역 후보가 없을 때의 안내
  emptyCard: {
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  emptyTitle: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
    color: COLORS.text,
  },
  emptyDescription: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },

  // 지역 추천 카드
  recommendationCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  recommendationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  recommendationIcon: {
    fontSize: 26,
    color: COLORS.primary,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    color: COLORS.text,
  },
  description: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 21,
    color: COLORS.secondaryText,
  },
  recommendButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.mint,
  },
  recommendButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
  },
  forwardArrow: {
    fontSize: 24,
    lineHeight: 26,
    color: COLORS.primary,
  },

  // 투표 설정 버튼
  voteButton: {
    marginTop: 24,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  voteButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },

  // 일정 관리 복귀 버튼
  returnButton: {   
    marginTop: 8,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  returnButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
  },
});