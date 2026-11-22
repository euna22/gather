import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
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
import { useRegionCandidates } from "@/hooks/use-region-candidates";

const BACKEND_URL = "http://localhost:8080";
const REQUEST_TIMEOUT_MS = 120_000;

const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  selected: "#E8F4EF",
  border: "#D5E8E0",
  text: "#19221E",
  secondaryText: "#68756F",
  inactive: "#E4EBE7",
  error: "#A43737",
};

type IconName = ComponentProps<typeof Ionicons>["name"];

type Importance = {
  timeImportance: number;
  transferImportance: number;
  costImportance: number;
};

type ParticipantInput = Importance & {
  participantId: string;
  origin: string;
};

type PreferenceOption = {
  key: "time" | "cost" | "transfer";
  label: string;
  icon: IconName;
  values: Importance;
};

type RankedRegion = {
  rank: number;
  regionName: string;
  score: number;
  avgMinutes: number;
  maxMinutes: number;
  avgTransfers: number;
  avgCost: number;
};

type GroupWeights = {
  avgTime: number;
  maxTime: number;
  avgTransfers: number;
  avgCost: number;
};

// 추천 응답의 candidates에 들어 있는 좌표
type CandidateStation = {
  regionName: string;
  lat: number;
  lng: number;
};

// 화면에서 사용할 추천 순위 + 좌표
type RankedCandidate = RankedRegion & {
  lat: number;
  lng: number;
};

type TestResult = {
  ranking: RankedCandidate[];
  weights: GroupWeights;
  elapsedSeconds: number;
  participants: ParticipantInput[];
};

const PREFERENCE_OPTIONS: PreferenceOption[] = [
  {
    key: "time",
    label: "이동시간이 짧은 경로",
    icon: "time-outline",
    values: {
      timeImportance: 5,
      transferImportance: 3,
      costImportance: 2,
    },
  },
  {
    key: "cost",
    label: "교통비가 저렴한 경로",
    icon: "wallet-outline",
    values: {
      timeImportance: 2,
      transferImportance: 3,
      costImportance: 5,
    },
  },
  {
    key: "transfer",
    label: "환승이 적은 경로",
    icon: "subway-outline",
    values: {
      timeImportance: 2,
      transferImportance: 5,
      costImportance: 3,
    },
  },
];

const IMPORTANCE_FIELDS: {
  key: keyof Importance;
  label: string;
}[] = [
  { key: "timeImportance", label: "이동 시간" },
  { key: "transferImportance", label: "환승 횟수" },
  { key: "costImportance", label: "교통비" },
];

const LEVELS = [1, 2, 3, 4, 5];

function createInitialParticipants(): ParticipantInput[] {
  const origins = [
    "서울대입구역 2호선",
    "왕십리역",
    "홍대입구역",
  ];

  return origins.map((origin, index) => ({
    participantId: `test-participant-${index + 1}`,
    origin,
    timeImportance: 5,
    transferImportance: 3,
    costImportance: 2,
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRankedRegion(value: unknown): value is RankedRegion {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.regionName === "string" &&
    isFiniteNumber(value.rank) &&
    isFiniteNumber(value.score) &&
    isFiniteNumber(value.avgMinutes) &&
    isFiniteNumber(value.maxMinutes) &&
    isFiniteNumber(value.avgTransfers) &&
    isFiniteNumber(value.avgCost)
  );
}

function isGroupWeights(value: unknown): value is GroupWeights {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isFiniteNumber(value.avgTime) &&
    isFiniteNumber(value.maxTime) &&
    isFiniteNumber(value.avgTransfers) &&
    isFiniteNumber(value.avgCost)
  );
}

function isCandidateStation(value: unknown): value is CandidateStation {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.regionName === "string" &&
    value.regionName.trim().length > 0 &&
    isFiniteNumber(value.lat) &&
    value.lat >= -90 &&
    value.lat <= 90 &&
    isFiniteNumber(value.lng) &&
    value.lng >= -180 &&
    value.lng <= 180
  );
}

function readRecommendation(data: unknown): {
  ranking: RankedCandidate[];
  weights: GroupWeights;
} {
  if (!isRecord(data) || !isRecord(data.recommendation)) {
    throw new Error("추천 응답에 recommendation 항목이 없어요.");
  }

  const { ranking, weights } = data.recommendation;
  const candidates = data.candidates;

  if (!Array.isArray(ranking) || !ranking.every(isRankedRegion)) {
    throw new Error("추천 순위의 응답 형식을 확인해 주세요.");
  }

  if (!isGroupWeights(weights)) {
    throw new Error("추천 가중치의 응답 형식을 확인해 주세요.");
  }

  if (
    !Array.isArray(candidates) ||
    !candidates.every(isCandidateStation)
  ) {
    throw new Error("추천 후보의 좌표 응답 형식을 확인해 주세요.");
  }

  const coordinatesByName = new Map(
    candidates.map((candidate) => [
      candidate.regionName.trim(),
      candidate,
    ]),
  );

  const rankedCandidates: RankedCandidate[] = ranking.map((region) => {
    const coordinates = coordinatesByName.get(region.regionName.trim());

    if (!coordinates) {
      throw new Error(`${region.regionName}의 좌표를 찾지 못했어요.`);
    }

    return {
      ...region,
      lat: coordinates.lat,
      lng: coordinates.lng,
    };
  });

  return {
    ranking: rankedCandidates,
    weights,
  };
}

function readServerError(data: unknown, status: number): string {
  if (status === 401) {
    return "로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.";
  }

  if (status === 403) {
    return "추천 API에 접근할 권한이 없어요.";
  }

  if (isRecord(data)) {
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

function matchesPreference(
  participant: ParticipantInput,
  values: Importance,
): boolean {
  return (
    participant.timeImportance === values.timeImportance &&
    participant.transferImportance === values.transferImportance &&
    participant.costImportance === values.costImportance
  );
}

export default function RecommendTestScreen() {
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

  const {
    candidates: savedCandidates,
    ready: candidatesReady,
    loading: candidatesLoading,
    error: candidateError,
    busy: savingCandidate,
    reload: reloadCandidates,
    addCandidate,
  } = useRegionCandidates(meetingId);

  const savedRegionNames = new Set(
    savedCandidates.map((candidate) => candidate.regionName),
  );

  const [participants, setParticipants] = useState<ParticipantInput[]>(
    createInitialParticipants,
  );

  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);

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
    if (savingCandidate) return;
    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (!meetingId) {
      router.replace("/home");
      return;
    }

    router.replace({
      pathname: "/meetingregion",
      params: {
        meetingId,
        title: meetingTitle,
      },
    });
  }

// 직접 URL로 들어온 경우에도 후보 관리 화면으로 이동합니다.
function openCandidateList() {
  if (!meetingId || savingCandidate) return;
  router.replace({ pathname: "/meetingregion", params: { meetingId, title: meetingTitle } });
}

async function handleAddCandidate(region: RankedCandidate) {
  if (!meetingId) {
    setError("모임 정보가 없어요. 일정 관리에서 다시 들어와 주세요.");
    return;
  }
  await addCandidate({
    regionName: region.regionName,
    latitude: region.lat,
    longitude: region.lng,
  });
}

  function updateParticipant(
    participantId: string,
    changes: Partial<Omit<ParticipantInput, "participantId">>,
  ) {
    if (requestRef.current) {
      return;
    }

    setParticipants((current) =>
      current.map((participant) =>
        participant.participantId === participantId
          ? { ...participant, ...changes }
          : participant,
      ),
    );

    // 수정된 조건과 이전 결과가 섞이지 않도록 결과를 초기화합니다.
    setResult(null);
    setError(null);
  }

  function toggleDetails(participantId: string) {
    setExpandedIds((current) =>
      current.includes(participantId)
        ? current.filter((id) => id !== participantId)
        : [...current, participantId],
    );
  }

  async function runRecommendation() {
    if (requestRef.current) {
      return;
    }

    const submittedParticipants = participants.map((participant) => ({
      ...participant,
      origin: participant.origin.trim(),
    }));

    const missingOriginIndex = submittedParticipants.findIndex(
      (participant) => !participant.origin,
    );

    if (missingOriginIndex !== -1) {
      setError(
        `참여자 ${missingOriginIndex + 1}의 출발지를 입력해 주세요.`,
      );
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
            participants: submittedParticipants,
            fairness: 0.3,
            maxCandidates: 6,
          }),
        },
      );

      const responseText = await response.text();
      let data: unknown = null;

      try {
        data = JSON.parse(responseText);
      } catch {
        if (response.ok) {
          throw new Error(
            "서버가 JSON 형식의 추천 결과를 반환하지 않았어요.",
          );
        }
      }

      if (!response.ok) {
        throw new Error(readServerError(data, response.status));
      }

      const recommendation = readRecommendation(data);

      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }

      setResult({
        ...recommendation,
        participants: submittedParticipants,
        elapsedSeconds: (Date.now() - startedAt) / 1000,
      });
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
          "서버 응답을 받지 못했어요. 백엔드 실행 상태와 브라우저 Console을 확인해 주세요.",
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
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            disabled={savingCandidate}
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
          세 참여자의 출발지와 이동 선호도를 입력해 주세요.
          추천 결과에서 원하는 지역을 모임 후보로 추가할 수 있어요.
        </Text>

        {!meetingId && (
          <Text style={styles.loadingText}>
            추천 테스트는 가능해요. 후보를 추가하려면 홈에서 모임을 선택한 뒤
            만남 지역 관리로 들어와 주세요.
          </Text>
        )}

        {participants.map((participant, index) => {
          const expanded = expandedIds.includes(
            participant.participantId,
          );

          const selectedPreference = PREFERENCE_OPTIONS.find((option) =>
            matchesPreference(participant, option.values),
          );

          return (
            <View
              key={participant.participantId}
              style={styles.participantCard}
            >
              <View style={styles.participantHeader}>
                <View style={styles.personIcon}>
                  <Ionicons
                    name="person-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                </View>

                <Text style={styles.participantTitle}>
                  참여자 {index + 1}
                </Text>
              </View>

              <Text style={styles.smallLabel}>출발지</Text>
              <Text style={styles.question}>
                어디에서 출발하나요?
              </Text>

              <View style={styles.searchBox}>
                <Ionicons
                  name="search-outline"
                  size={19}
                  color={COLORS.secondaryText}
                />

                <TextInput
                  accessibilityLabel={`참여자 ${index + 1} 출발지`}
                  style={styles.input}
                  placeholder="역 이름 또는 주소 입력"
                  placeholderTextColor={COLORS.secondaryText}
                  value={participant.origin}
                  editable={!loading}
                  maxLength={100}
                  onChangeText={(origin) =>
                    updateParticipant(participant.participantId, {
                      origin,
                    })
                  }
                />
              </View>

              <Text style={styles.inputHint}>
                추천 요청 시 입력한 장소를 검색해요.
              </Text>

              <Text style={[styles.smallLabel, styles.preferenceLabel]}>
                이동 선호도
              </Text>

              <Text style={styles.question}>
                이동할 때 가장 중요한 것은?
              </Text>

              {PREFERENCE_OPTIONS.map((option) => {
                const selected =
                  selectedPreference?.key === option.key;

                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="radio"
                    accessibilityLabel={`참여자 ${index + 1}, ${option.label}`}
                    accessibilityState={{
                      checked: selected,
                      disabled: loading,
                    }}
                    disabled={loading}
                    onPress={() =>
                      updateParticipant(
                        participant.participantId,
                        option.values,
                      )
                    }
                    style={[
                      styles.preferenceOption,
                      selected && styles.selectedOption,
                      loading && styles.disabled,
                    ]}
                  >
                    <View style={styles.optionIcon}>
                      <Ionicons
                        name={option.icon}
                        size={21}
                        color={COLORS.primary}
                      />
                    </View>

                    <Text style={styles.optionText}>
                      {option.label}
                    </Text>

                    <Ionicons
                      name={
                        selected
                          ? "radio-button-on"
                          : "radio-button-off"
                      }
                      size={22}
                      color={
                        selected
                          ? COLORS.primary
                          : COLORS.border
                      }
                    />
                  </Pressable>
                );
              })}

              <View style={styles.preferenceSummary}>
                <Text style={styles.summaryTitle}>
                  {selectedPreference
                    ? selectedPreference.label
                    : "직접 설정"}
                </Text>

                <Text style={styles.summaryText}>
                  시간 {participant.timeImportance} · 환승{" "}
                  {participant.transferImportance} · 비용{" "}
                  {participant.costImportance}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`참여자 ${index + 1} 상세 설정 ${
                  expanded ? "닫기" : "열기"
                }`}
                accessibilityState={{ expanded }}
                onPress={() =>
                  toggleDetails(participant.participantId)
                }
                style={styles.detailsButton}
              >
                <Text style={styles.detailsButtonText}>
                  상세 설정 {expanded ? "닫기" : "열기"}
                </Text>

                <Ionicons
                  name={expanded ? "chevron-up" : "chevron-down"}
                  size={17}
                  color={COLORS.primary}
                />
              </Pressable>

              {expanded && (
                <View style={styles.detailsCard}>
                  <Text style={styles.detailsHint}>
                    숫자가 클수록 더 중요하게 반영해요.
                  </Text>

                  {IMPORTANCE_FIELDS.map((field, fieldIndex) => (
                    <ImportanceControl
                      key={field.key}
                      label={field.label}
                      participantNumber={index + 1}
                      value={participant[field.key]}
                      disabled={loading}
                      showDivider={fieldIndex > 0}
                      onChange={(value) =>
                        updateParticipant(
                          participant.participantId,
                          { [field.key]: value },
                        )
                      }
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}

        <View style={styles.infoBox}>
          <Ionicons
            name="information-circle-outline"
            size={21}
            color={COLORS.primary}
          />

          <Text style={styles.infoText}>
            기본 선호는 시간 5 · 환승 3 · 비용 2예요.
            세 사람의 선호 비율을 함께 반영해 추천해요.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: loading,
            busy: loading,
          }}
          disabled={loading}
          onPress={runRecommendation}
          style={[
            styles.testButton,
            loading && styles.disabled,
          ]}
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
            {loading ? "추천 계산 중..." : "세 사람의 추천 결과 보기"}
          </Text>
        </Pressable>

        {loading && (
          <Text style={styles.loadingText}>
            출발지를 검색하고 후보 역까지의 이동 정보를 조회하고 있어요.
          </Text>
        )}

        {error && (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          </View>
        )}

        {meetingId && (
          <View style={styles.conditionsCard}>
            <Text style={styles.conditionsTitle}>이 모임에 저장된 후보</Text>
            <Text style={styles.description}>
              {candidatesLoading ? "후보 목록을 확인하고 있어요." : candidatesReady ? `${savedCandidates.length}개 등록됨` : "후보 목록을 확인해 주세요."}
            </Text>
            {!!candidateError && <Text accessibilityRole="alert" style={styles.errorText}>{candidateError}</Text>}
            <Pressable accessibilityRole="button" disabled={savingCandidate || candidatesLoading}
              onPress={reloadCandidates} style={styles.detailsButton}>
              <Text style={styles.detailsButtonText}>후보 목록 새로고침</Text>
            </Pressable>
          </View>
        )}

        {result && (
          <View style={styles.resultSection}>
            <View style={styles.resultHeader}>
              <Text style={styles.sectionTitle}>추천 결과</Text>

              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {result.ranking.length}개
                </Text>
              </View>
            </View>

            <Text style={styles.resultDescription}>
              응답 시간 {formatNumber(result.elapsedSeconds)}초
            </Text>

            <View style={styles.conditionsCard}>
              <Text style={styles.conditionsTitle}>
                이번 추천에 사용한 조건
              </Text>

              {result.participants.map((participant, index) => (
                <View
                  key={participant.participantId}
                  style={styles.submittedParticipant}
                >
                  <Text style={styles.submittedOrigin}>
                    참여자 {index + 1} · {participant.origin}
                  </Text>

                  <Text style={styles.summaryText}>
                    시간 {participant.timeImportance} · 환승{" "}
                    {participant.transferImportance} · 비용{" "}
                    {participant.costImportance}
                  </Text>
                </View>
              ))}

              <View style={styles.weightsSection}>
                <Text style={styles.conditionsTitle}>
                  백엔드가 계산한 그룹 가중치
                </Text>

                <MetricRow
                  label="평균 이동 시간"
                  value={`${formatNumber(
                    result.weights.avgTime * 100,
                  )}%`}
                />

                <MetricRow
                  label="최대 이동 시간"
                  value={`${formatNumber(
                    result.weights.maxTime * 100,
                  )}%`}
                />

                <MetricRow
                  label="평균 환승 횟수"
                  value={`${formatNumber(
                    result.weights.avgTransfers * 100,
                  )}%`}
                />

                <MetricRow
                  label="평균 교통비"
                  value={`${formatNumber(
                    result.weights.avgCost * 100,
                  )}%`}
                />
              </View>
            </View>

            {result.ranking.length === 0 ? (
              <View style={styles.resultCard}>
                <Text style={styles.description}>
                  요청은 성공했지만 추천 결과가 비어 있어요.
                </Text>
              </View>
            ) : (
              result.ranking.map((region) => (
                <View
                  key={`${region.rank}-${region.regionName}`}
                  style={styles.resultCard}
                >
                  <View style={styles.regionHeader}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>
                        {region.rank}
                      </Text>
                    </View>

                    <Text style={styles.regionName}>
                      {region.regionName}
                    </Text>

                    {region.rank === 1 && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          추천 1순위
                        </Text>
                      </View>
                    )}
                  </View>

                  <MetricRow
                    label="평균 이동 시간"
                    value={`${formatNumber(region.avgMinutes)}분`}
                  />

                  <MetricRow
                    label="최대 이동 시간"
                    value={`${formatNumber(region.maxMinutes)}분`}
                  />

                  <MetricRow
                    label="평균 환승 횟수"
                    value={`${formatNumber(region.avgTransfers)}회`}
                  />

                  <MetricRow
                    label="평균 교통비"
                    value={`${formatNumber(region.avgCost, 0)}원`}
                  />

                  <Text style={styles.scoreText}>
                    TOPSIS 점수 {region.score.toFixed(4)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${region.regionName} 후보로 추가`}
                    accessibilityState={{
                      disabled:
                        !meetingId || !candidatesReady || savingCandidate ||
                        savedRegionNames.has(region.regionName.trim()),
                    }}
                    disabled={
                      !meetingId || !candidatesReady || savingCandidate ||
                      savedRegionNames.has(region.regionName.trim())
                    }
                    onPress={() => void handleAddCandidate(region)}
                    style={[
                      styles.addCandidateButton,
                      savedRegionNames.has(region.regionName.trim()) &&
                      styles.addedCandidateButton,
                      !meetingId && styles.disabled,
                    ]}
                  >
                    <Ionicons
                      name={
                        savedRegionNames.has(region.regionName.trim())
                          ? "checkmark-circle-outline"
                          : "add-circle-outline"
                      }
                      size={20}
                      color={COLORS.primary}
                    />

                    <Text style={styles.addCandidateText}>
                      {!meetingId
                        ? "모임에서 들어오면 추가할 수 있어요"
                        : savedRegionNames.has(region.regionName.trim())
                          ? "후보에 추가됨"
                          : savingCandidate ? "저장 중..." : !candidatesReady ? "후보 목록 확인 필요" : "후보로 추가"}
                      </Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>
        )}
        {meetingId && (
          <Pressable
            accessibilityRole="button"
            disabled={savingCandidate}
            onPress={openCandidateList}
            style={styles.candidateListButton}
          >
            <Text style={styles.candidateListButtonText}>
              후보 목록 확인 · {candidatesReady ? `${savedCandidates.length}개` : "확인 필요"}
            </Text>

            <Ionicons
              name="chevron-forward"
              size={19}
              color={COLORS.white}
            />
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ImportanceControl({
  label,
  participantNumber,
  value,
  disabled,
  showDivider,
  onChange,
}: {
  label: string;
  participantNumber: number;
  value: number;
  disabled: boolean;
  showDivider: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <View
      style={[
        styles.importanceControl,
        showDivider && styles.importanceDivider,
      ]}
    >
      <View style={styles.importanceHeader}>
        <Text style={styles.importanceLabel}>{label}</Text>

        <View style={styles.badge}>
          <Text style={styles.badgeText}>{value}단계</Text>
        </View>
      </View>

      <View style={styles.levelRow}>
        {LEVELS.map((level) => (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityLabel={`참여자 ${participantNumber}, ${label} 중요도 ${level}단계`}
            accessibilityState={{
              checked: value === level,
              disabled,
            }}
            disabled={disabled}
            onPress={() => onChange(level)}
            style={[
              styles.levelButton,
              disabled && styles.disabled,
            ]}
          >
            <View
              style={[
                styles.levelBar,
                level <= value && styles.activeLevelBar,
              ]}
            />

            <Text
              style={[
                styles.levelNumber,
                value === level && styles.selectedLevelNumber,
              ]}
            >
              {level}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function MetricRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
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
  participantCard: {
    marginTop: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  participantHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 22,
  },
  personIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  participantTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
  },
  smallLabel: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  question: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    color: COLORS.text,
  },
  searchBox: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
  },
  inputHint: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondaryText,
  },
  preferenceLabel: {
    marginTop: 24,
  },
  preferenceOption: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
  },
  selectedOption: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.selected,
  },
  optionIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: COLORS.mint,
  },
  optionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.text,
  },
  preferenceSummary: {
    marginTop: 6,
    gap: 4,
  },
  summaryTitle: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  summaryText: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  detailsButton: {
    minHeight: 44,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  detailsButtonText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  detailsCard: {
    marginTop: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.white,
  },
  detailsHint: {
    marginBottom: 2,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.secondaryText,
  },
  importanceControl: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  importanceDivider: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  importanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  importanceLabel: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.text,
  },
  levelRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 5,
  },
  levelButton: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    gap: 5,
  },
  levelBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.inactive,
  },
  activeLevelBar: {
    backgroundColor: COLORS.primary,
  },
  levelNumber: {
    fontSize: 10,
    lineHeight: 14,
    textAlign: "center",
    color: COLORS.secondaryText,
  },
  selectedLevelNumber: {
    fontWeight: "700",
    color: COLORS.primary,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: COLORS.mint,
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },
  infoBox: {
    marginTop: 20,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    backgroundColor: COLORS.mint,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.primary,
  },
  testButton: {
    marginTop: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
  },
  disabled: {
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
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.text,
  },
  resultDescription: {
    marginTop: 8,
    marginBottom: 14,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  conditionsCard: {
    padding: 16,
    marginBottom: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  conditionsTitle: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.primary,
  },
  submittedParticipant: {
    marginTop: 12,
    gap: 3,
  },
  submittedOrigin: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "600",
    color: COLORS.text,
  },
  weightsSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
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
    lineHeight: 26,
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
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  metricValue: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.text,
  },
  scoreText: {
    marginTop: 16,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  addCandidateButton: {
  marginTop: 16,
  paddingVertical: 12,
  paddingHorizontal: 12,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: COLORS.border,
  backgroundColor: COLORS.mint,
},
addedCandidateButton: {
  backgroundColor: COLORS.background,
},
addCandidateText: {
  flexShrink: 1,
  fontSize: 13,
  lineHeight: 20,
  fontWeight: "700",
  color: COLORS.primary,
  textAlign: "center",
},
candidateListButton: {
  marginTop: 20,
  paddingVertical: 16,
  paddingHorizontal: 16,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  borderRadius: 16,
  backgroundColor: COLORS.primary,
},
candidateListButtonText: {
  fontSize: 15,
  lineHeight: 22,
  fontWeight: "700",
  color: COLORS.white,
},
});