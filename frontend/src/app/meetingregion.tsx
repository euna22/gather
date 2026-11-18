import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  removeRegionCandidate,
  useRegionCandidates,
} from "@/stores/region-candidate-store";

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

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
    title?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const title = Array.isArray(params.title)
    ? params.title[0]
    : params.title;

  const meetingTitle = title?.trim() || "새 일정";
  const candidates = useRegionCandidates(meetingId);

  const [regionQuery, setRegionQuery] = useState("");
  const [searchMessage, setSearchMessage] = useState("");
  const [voteMessage, setVoteMessage] = useState("");

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (!meetingId) {
      router.replace("/home");
      return;
    }

    router.replace({
      pathname: "/meetingmanage",
      params: {
        meetingId,
        title: meetingTitle,
      },
    });
  }

  function openRecommendation() {
    if (!meetingId) {
      return;
    }

    router.push({
      pathname: "/recommendtest",
      params: {
        meetingId,
        title: meetingTitle,
      },
    });
  }

  function searchRegion() {
    if (!regionQuery.trim()) {
      setSearchMessage("검색할 지역 이름을 입력해 주세요.");
      return;
    }

    setSearchMessage(
      "직접 지역 검색은 연결 준비 중이에요. 아래 추천 기능에서 후보를 추가해 주세요.",
    );
  }

  function removeCandidate(regionName: string) {
    if (!meetingId) {
      return;
    }

    removeRegionCandidate(meetingId, regionName);
    setVoteMessage("");
  }

  if (!meetingId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.headerTitle}>
            모임 정보가 없어요.
          </Text>

          <Text style={styles.description}>
            홈에서 모임을 선택한 뒤 만남 지역 관리로 들어와 주세요.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/home")}
            style={styles.voteButton}
          >
            <Text style={styles.voteButtonText}>
              홈으로 돌아가기
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="일정 관리로 돌아가기"
            onPress={goBack}
            style={styles.backButton}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={COLORS.primary}
            />
          </Pressable>

          <Text style={styles.headerTitle}>
            만남 지역 관리
          </Text>
        </View>

        <Text style={styles.meetingTitle}>
          {meetingTitle}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            방식 1 · 출발지 입력 없이
          </Text>

          <Text style={styles.sectionTitle}>
            원하는 지역 직접 등록
          </Text>

          <View style={styles.searchBox}>
            <TextInput
              accessibilityLabel="지역 이름 검색"
              style={styles.searchInput}
              placeholder="지역이나 역 이름 검색"
              placeholderTextColor={COLORS.secondaryText}
              value={regionQuery}
              onChangeText={(text) => {
                setRegionQuery(text);
                setSearchMessage("");
              }}
              returnKeyType="search"
              onSubmitEditing={searchRegion}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="지역 검색"
              onPress={searchRegion}
              style={styles.searchButton}
            >
              <Text style={styles.searchButtonText}>
                검색
              </Text>
            </Pressable>
          </View>

          <Text style={styles.inputHint}>
            검색 결과에서 원하는 지역을 후보로 추가해요.
          </Text>

          {searchMessage !== "" && (
            <Text style={styles.noticeText}>
              {searchMessage}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.candidateTitle}>
              지역 후보
            </Text>

            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {candidates.length}개
              </Text>
            </View>
          </View>

          {candidates.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                아직 등록된 지역 후보가 없어요.
              </Text>

              <Text style={styles.emptyDescription}>
                아래에서 추천받고 원하는 지역을 후보로 추가해 보세요.
              </Text>
            </View>
          ) : (
            candidates.map((candidate) => (
              <View
                key={candidate.regionName}
                style={styles.candidateCard}
              >
                <View style={styles.iconBox}>
                  <Ionicons
                    name="location-outline"
                    size={24}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.candidateBody}>
                  <Text style={styles.candidateName}>
                    {candidate.regionName}
                  </Text>

                  <Text style={styles.candidateDescription}>
                    추천 결과에서 추가한 지역
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${candidate.regionName} 후보 삭제`}
                  onPress={() =>
                    removeCandidate(candidate.regionName)
                  }
                  style={styles.removeButton}
                >
                  <Ionicons
                    name="close-outline"
                    size={23}
                    color={COLORS.secondaryText}
                  />
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            방식 2 · 선택 사항
          </Text>

          <Text style={styles.sectionTitle}>
            이동 조건으로 추천받기
          </Text>

          <View style={styles.recommendationCard}>
            <View style={styles.recommendationHeader}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="sparkles-outline"
                  size={24}
                  color={COLORS.primary}
                />
              </View>

              <Text style={styles.cardTitle}>
                참여자에게 맞는 지역 추천
              </Text>
            </View>

            <Text style={styles.description}>
              참여자들의 출발지와 이동 선호도를 입력하고,
              추천 결과에서 원하는 지역을 후보로 추가해요.
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={openRecommendation}
              style={styles.recommendButton}
            >
              <Text style={styles.recommendButtonText}>
                추천 시작
              </Text>

              <Ionicons
                name="chevron-forward"
                size={19}
                color={COLORS.primary}
              />
            </Pressable>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: candidates.length === 0,
          }}
          disabled={candidates.length === 0}
          onPress={() =>
            setVoteMessage("지역 투표 설정 화면은 연결 준비 중이에요.")
          }
          style={[
            styles.voteButton,
            candidates.length === 0 && styles.disabledButton,
          ]}
        >
          <Text style={styles.voteButtonText}>
            등록 후보로 투표 설정
          </Text>
        </Pressable>

        {voteMessage !== "" && (
          <Text style={styles.noticeText}>
            {voteMessage}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={goBack}
          style={styles.returnButton}
        >
          <Text style={styles.returnButtonText}>
            일정 관리로 돌아가기
          </Text>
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
  noticeText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.primary,
  },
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
  candidateCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  candidateBody: {
    flex: 1,
    minWidth: 0,
  },
  candidateName: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    color: COLORS.text,
  },
  candidateDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  removeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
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
  voteButton: {
    marginTop: 24,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  disabledButton: {
    opacity: 0.5,
  },
  voteButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },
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