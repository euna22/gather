import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = "http://localhost:8080";
const REQUEST_TIMEOUT_MS = 120_000;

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

// 테스트용 API의 recommendation.ranking에 들어 있는 항목
type RankedRegion = {
  rank: number;
  regionName: string;
  score: number;
  avgMinutes: number;
  maxMinutes: number;
  avgTransfers: number;
  avgCost: number;
};

type TestResult = {
  ranking: RankedRegion[];
  elapsedSeconds: number;
  origins: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRankedRegion(value: unknown): value is RankedRegion {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.regionName === "string" &&
    typeof value.rank === "number" &&
    Number.isFinite(value.rank) &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    typeof value.avgMinutes === "number" &&
    Number.isFinite(value.avgMinutes) &&
    typeof value.maxMinutes === "number" &&
    Number.isFinite(value.maxMinutes) &&
    typeof value.avgTransfers === "number" &&
    Number.isFinite(value.avgTransfers) &&
    typeof value.avgCost === "number" &&
    Number.isFinite(value.avgCost)
  );
}

function readRanking(data: unknown): RankedRegion[] {
  if (!isRecord(data) || !isRecord(data.recommendation)) {
    throw new Error("추천 응답에 recommendation 항목이 없어요.");
  }

  const ranking: unknown = data.recommendation.ranking;

  if (!Array.isArray(ranking) || !ranking.every(isRankedRegion)) {
    throw new Error("추천 결과의 형식이 예상과 달라요.");
  }

  return ranking;
}

function readServerError(data: unknown, status: number): string {
  if (status === 401) {
    return "로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.";
  }

  if (status === 403) {
    return "추천 API에 접근할 권한이 없어요.";
  }

  if (isRecord(data)) {
    // 서버의 오류 응답에 설명이 있으면 함께 표시
    for (const field of ["detail", "message", "error"]) {
      const message = data[field];

      if (typeof message === "string" && message.trim()) {
        return `HTTP ${status} · ${message}`;
      }
    }
  }

  return `추천 요청에 실패했어요. HTTP ${status}`;
}

function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString("ko-KR", {
    maximumFractionDigits: digits,
  });
}

export default function RecommendTestScreen() {
  const router = useRouter();

  const { meetingId } = useLocalSearchParams<{
    meetingId?: string;
  }>();

  // 직접 수정해서 여러 출발지 조합으로 시험 가능
  const [firstOrigin, setFirstOrigin] = useState("서울대입구역 2호선");
  const [secondOrigin, setSecondOrigin] = useState("왕십리역");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);

  // 빠른 연속 클릭으로 요청이 중복되는 것을 방지
  const requestRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
    };
  }, []);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace({
      pathname: "/meetingregion",
      params: {
        meetingId: meetingId,
      },
    });
  }

  async function runRecommendation() {
    if (requestRef.current) {
      return;
    }

    const origins = [firstOrigin.trim(), secondOrigin.trim()];

    if (origins.some((origin) => !origin)) {
      setError("두 참여자의 출발지를 모두 입력해 주세요.");
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;

    setLoading(true);
    setError(null);
    setResult(null);

    const startedAt = Date.now();
    let timedOut = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(
        `${BACKEND_URL}/api/meetings/test/recommendations`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            participants: origins.map((origin, index) => ({
              // 추천 계산 안에서 참여자를 구분하는 테스트용 식별자
              participantId: `test-participant-${index + 1}`,
              origin,

              // 시간·환승·비용을 같은 비중으로 반영
              timeImportance: 1,
              transferImportance: 1,
              costImportance: 1,
            })),

            // 가장 오래 이동하는 사람의 시간을 반영하는 비중
            fairness: 0.3,

            // 후보 역 최대 개수
            maxCandidates: 6,
          }),
        },
      );

      // 오류 응답이 JSON이 아닌 경우도 처리
      const responseText = await response.text();
      let data: unknown = null;

      try {
        data = JSON.parse(responseText);
      } catch {
        if (response.ok) {
          throw new Error("서버가 JSON 형식의 추천 결과를 반환하지 않았어요.");
        }
      }

      if (!response.ok) {
        throw new Error(readServerError(data, response.status));
      }

      const ranking = readRanking(data);

      if (mountedRef.current && !controller.signal.aborted) {
        setResult({
          ranking,
          origins,
          elapsedSeconds: (Date.now() - startedAt) / 1000,
        });
      }
    } catch (caught: unknown) {
      if (!mountedRef.current) {
        return;
      }

      if (timedOut) {
        setError(
          "추천 요청이 120초를 초과했어요. 백엔드 터미널에서 진행 상황을 확인해 주세요.",
        );
      } else if (caught instanceof TypeError) {
        setError(
          "서버 응답을 받지 못했어요. 백엔드 실행 상태와 브라우저 Console 오류를 확인해 주세요.",
        );
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "추천을 실행하는 중 오류가 발생했어요.",
        );
      }
    } finally {
      clearTimeout(timeoutId);

      if (requestRef.current === controller) {
        requestRef.current = null;
      }

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* 화면 제목 */}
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

          <Text style={styles.title}>지역 추천 테스트</Text>
        </View>

        <Text style={styles.description}>
          출발지 두 곳을 입력하고 실제 추천 결과를 확인해요.
          이번 테스트 결과는 모임 후보로 저장되지 않아요.
        </Text>

        {/* 출발지 입력 */}
        <View style={styles.inputCard}>
          <Text style={styles.label}>참여자 1 출발지</Text>

          <TextInput
            accessibilityLabel="참여자 1 출발지"
            style={styles.input}
            placeholder="예: 서울대입구역 2호선"
            placeholderTextColor={COLORS.secondaryText}
            value={firstOrigin}
            onChangeText={setFirstOrigin}
            editable={!loading}
            maxLength={100}
          />

          <Text style={[styles.label, styles.secondLabel]}>
            참여자 2 출발지
          </Text>

          <TextInput
            accessibilityLabel="참여자 2 출발지"
            style={styles.input}
            placeholder="예: 왕십리역"
            placeholderTextColor={COLORS.secondaryText}
            value={secondOrigin}
            onChangeText={setSecondOrigin}
            editable={!loading}
            maxLength={100}
          />

          <View style={styles.preferenceBox}>
            <Ionicons
              name="options-outline"
              size={20}
              color={COLORS.primary}
            />
            <Text style={styles.preferenceText}>
              시간·환승·비용 중요도는 1 : 1 : 1로 테스트해요.
            </Text>
          </View>
        </View>

        {/* 추천 요청 */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={runRecommendation}
          style={[styles.testButton, loading && styles.disabledButton]}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Ionicons
              name="sparkles-outline"
              size={22}
              color={COLORS.white}
            />
          )}

          <Text style={styles.testButtonText}>
            {loading ? "추천 계산 중..." : "추천 테스트"}
          </Text>
        </Pressable>

        {loading && (
          <Text style={styles.loadingText}>
            출발지와 후보 역 사이의 이동 정보를 조회하고 있어요.
          </Text>
        )}

        {/* 웹에서도 볼 수 있도록 오류를 화면에 표시 */}
        {error && (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          </View>
        )}

        {/* 실제 API 응답 */}
        {result && (
          <View style={styles.resultSection}>
            <View style={styles.resultHeader}>
              <Text style={styles.sectionTitle}>추천 결과</Text>
              <Text style={styles.countText}>
                {result.ranking.length}개
              </Text>
            </View>

            <Text style={styles.resultDescription}>
              {result.origins.join(" · ")}
              {"\n"}
              응답 시간 {formatNumber(result.elapsedSeconds)}초
            </Text>

            {result.ranking.length === 0 ? (
              <View style={styles.resultCard}>
                <Text style={styles.description}>
                  요청은 성공했지만 추천 결과가 비어 있어요.
                </Text>
              </View>
            ) : (
              result.ranking.map((region) => (
                <View key={region.rank} style={styles.resultCard}>
                  <View style={styles.regionHeader}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>{region.rank}</Text>
                    </View>

                    <Text style={styles.regionName}>
                      {region.regionName}
                    </Text>
                  </View>

                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>평균 이동 시간</Text>
                    <Text style={styles.metricValue}>
                      {formatNumber(region.avgMinutes)}분
                    </Text>
                  </View>

                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>최대 이동 시간</Text>
                    <Text style={styles.metricValue}>
                      {formatNumber(region.maxMinutes)}분
                    </Text>
                  </View>

                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>평균 환승 횟수</Text>
                    <Text style={styles.metricValue}>
                      {formatNumber(region.avgTransfers)}회
                    </Text>
                  </View>

                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>평균 교통비</Text>
                    <Text style={styles.metricValue}>
                      {formatNumber(region.avgCost, 0)}원
                    </Text>
                  </View>

                  <Text style={styles.scoreText}>
                    TOPSIS 점수 {region.score.toFixed(4)}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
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
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  backButton: {
    width: 27,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: COLORS.primary,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.secondaryText,
  },
  inputCard: {
    marginTop: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  label: {
    marginBottom: 10,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  secondLabel: {
    marginTop: 20,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    fontSize: 16,
    color: COLORS.text,
  },
  preferenceBox: {
    marginTop: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  preferenceText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.primary,
  },
  testButton: {
    marginTop: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  disabledButton: {
    opacity: 0.65,
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    color: COLORS.secondaryText,
  },
  errorCard: {
    marginTop: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E8C5C5",
    borderRadius: 14,
    backgroundColor: "#FFF5F5",
  },
  errorText: {
    fontSize: 13,
    lineHeight: 21,
    color: COLORS.error,
  },
  resultSection: {
    marginTop: 28,
  },
  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },
  countText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  resultDescription: {
    marginTop: 8,
    marginBottom: 16,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  resultCard: {
    marginBottom: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  regionHeader: {
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rankBadge: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: COLORS.mint,
  },
  rankText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
  },
  regionName: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  metricRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  metricLabel: {
    fontSize: 13,
    color: COLORS.secondaryText,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  scoreText: {
    marginTop: 16,
    fontSize: 12,
    color: COLORS.secondaryText,
  },
});