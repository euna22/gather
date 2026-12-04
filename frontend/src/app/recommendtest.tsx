import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  saveDepartureApi,
  savePreferencesApi,
} from "../api/meeting-recommendations";

import type {
  DepartureInput,
  PreferenceInput,
} from "../api/meeting-recommendations";

import RegionMapPicker from "@/components/region-map-picker";
import { useCurrentUser } from "@/hooks/use-current-user";

type IconName = ComponentProps<typeof Ionicons>["name"];

type PreferenceKey =
  | "timeWeight"
  | "transferWeight"
  | "costWeight";

type PreferenceOption = {
  key: string;
  label: string;
  icon: IconName;
  values: PreferenceInput;
};

type ScreenProps = {
  meetingId: string;
  title: string;
  userName: string;
};

type BusyState = "save" | null;

const COLORS = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#2D5048",
  text: "#19221E",
  secondary: "#748079",
  mint: "#E3F3ED",
  selected: "#EAF4F0",
  border: "#D7E7DF",
  inactive: "#E5EBE7",
  error: "#A43737",
};

const OPTIONS: PreferenceOption[] = [
  {
    key: "time",
    label: "이동시간이 짧은 경로",
    icon: "time-outline",
    values: {
      timeWeight: 5,
      transferWeight: 3,
      costWeight: 2,
    },
  },
  {
    key: "cost",
    label: "교통비가 저렴한 경로",
    icon: "wallet-outline",
    values: {
      timeWeight: 2,
      transferWeight: 3,
      costWeight: 5,
    },
  },
  {
    key: "transfer",
    label: "환승이 적은 경로",
    icon: "train-outline",
    values: {
      timeWeight: 2,
      transferWeight: 5,
      costWeight: 3,
    },
  },
];

const FIELDS: {
  key: PreferenceKey;
  label: string;
}[] = [
  { key: "timeWeight", label: "이동 시간" },
  { key: "transferWeight", label: "환승 횟수" },
  { key: "costWeight", label: "교통비" },
];

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "요청을 처리하지 못했어요.";
}

export default function RecommendScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    meetingId?: string | string[];
    title?: string | string[];
  }>();

  const { user, loading, error } = useCurrentUser();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const title = Array.isArray(params.title)
    ? params.title[0]
    : params.title;

  if (loading) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.description}>
            로그인 정보를 확인하고 있어요.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user || !meetingId || !/^[1-9]\d*$/.test(meetingId)) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.center}>
          <Text style={styles.error}>
            {error || "로그인 또는 모임 정보를 확인해 주세요."}
          </Text>

          <Pressable
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/home");
              }
            }}
          >
            <Text style={styles.link}>돌아가기</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <MemberRecommendation
      key={`${meetingId}:${user.userId}`}
      meetingId={meetingId}
      title={title?.trim() || "모임"}
      userName={user.name?.trim() || "참여자"}
    />
  );
}

function MemberRecommendation({
  meetingId,
  title,
  userName,
}: ScreenProps) {
  const router = useRouter();

  const [departure, setDeparture] =
    useState<DepartureInput | null>(null);

  const [preferences, setPreferences] =
    useState<PreferenceInput>({
      timeWeight: 5,
      transferWeight: 3,
      costWeight: 2,
    });

  const [mapOpen, setMapOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [busy, setBusy] = useState<BusyState>(null);
  const [error, setError] = useState<string | null>(null);

  const generation = useRef(0);
  const locked = useRef(false);
  const activeRequest = useRef<AbortController | null>(null);

  const disabled = busy !== null;

  const selectedOption = OPTIONS.find(
    (option) =>
      option.values.timeWeight === preferences.timeWeight &&
      option.values.transferWeight === preferences.transferWeight &&
      option.values.costWeight === preferences.costWeight,
  );

  useFocusEffect(
    useCallback(() => {
      ++generation.current;
      locked.current = false;
      setBusy(null);
      return () => {
        ++generation.current;
        activeRequest.current?.abort();
      };
    }, [meetingId]),
  );

  function returnToRegion() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: "/meetingregion",
        params: { meetingId, title },
      });
    }
  }

  function openCandidateList() {
    if (locked.current) return;

    returnToRegion();
  }

  function changePreference(key: PreferenceKey, value: number) {
    if (locked.current) return;

    setPreferences((previous: PreferenceInput) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function saveMyInformation() {
    if (locked.current || disabled) return;

    if (!departure) {
      setError("지도에서 본인의 출발지를 선택해 주세요.");
      return;
    }

    locked.current = true;
    setBusy("save");
    setError(null);

    const current = generation.current;
    const controller = new AbortController();
    activeRequest.current = controller;

    const timer = setTimeout(() => controller.abort(), 30_000);
    let departureSaved = false;

    try {
      await saveDepartureApi(
        meetingId,
        departure,
        controller.signal,
      );

      departureSaved = true;

      await savePreferencesApi(
        meetingId,
        preferences,
        controller.signal,
      );

      if (generation.current !== current) return;

      returnToRegion();
    } catch (error: unknown) {
      if (generation.current !== current) return;


      const detail = controller.signal.aborted
        ? "서버 응답 시간이 초과되었어요."
        : errorMessage(error);

      setError(
        departureSaved
          ? `출발지는 저장했지만 선호도 저장 완료를 확인하지 못했어요. ${detail}`
          : `저장 완료를 확인하지 못했어요. ${detail}`,
      );
    } finally {
      clearTimeout(timer);

      if (generation.current === current) {
        activeRequest.current = null;
        locked.current = false;
        setBusy(null);
      }
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          disabled={busy !== null}
          onPress={openCandidateList}
          style={styles.backButton}
          accessibilityRole="button"
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={COLORS.primary}
          />
          <Text style={styles.link}>만남 지역 관리</Text>
        </Pressable>

        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>내 출발지·선호도</Text>
          <Text style={styles.description}>{title}</Text>
          <Text style={styles.helper}>
            이미 저장했다면 다시 입력하지 않아도 지역 관리에서 추천할 수 있어요.
            이 화면에는 기존 저장값이 자동으로 표시되지 않아요.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.memberHeader}>
            <View style={styles.memberIcon}>
              <Ionicons
                name="person-outline"
                size={28}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.memberName}>{userName}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>출발지</Text>
            <Text style={styles.question}>
              어디에서 출발하나요?
            </Text>

            <Pressable
              disabled={disabled}
              onPress={() => setMapOpen((previous) => !previous)}
              style={[
                styles.searchButton,
                disabled && styles.dimmed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="출발지 검색"
            >
              <Ionicons
                name="search-outline"
                size={24}
                color={COLORS.secondary}
              />

              <Text
                style={[
                  styles.searchText,
                  !departure && styles.placeholder,
                ]}
              >
                {departure?.departureName ||
                  "출발할 장소를 검색해 주세요"}
              </Text>

              <Ionicons
                name={mapOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={COLORS.secondary}
              />
            </Pressable>

            <Text style={styles.helper}>
              검색 결과에서 선택한 장소를 내 출발지로 저장해요.
            </Text>

            {mapOpen ? (
              <View
                style={Platform.OS === "web" ? styles.map : { marginTop: 4 }}
                pointerEvents={disabled ? "none" : "auto"}
              >
                <RegionMapPicker
                  onSelect={(selection) => {
                    if (locked.current) return;

                    setDeparture({
                      departureName: selection.regionName,
                      latitude: selection.latitude,
                      longitude: selection.longitude,
                    });

                    setMapOpen(false);
                    setError(null);
                  }}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>이동 선호도</Text>
            <Text style={styles.question}>
              이동할 때 가장 중요한 것은?
            </Text>

            <View style={styles.optionList}>
              {OPTIONS.map((option) => {
                const selected = selectedOption?.key === option.key;

                return (
                  <Pressable
                    key={option.key}
                    disabled={disabled}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: selected,
                      disabled,
                    }}
                    onPress={() => {
                      setPreferences({ ...option.values });
                    }}
                    style={[
                      styles.optionCard,
                      selected && styles.optionCardSelected,
                      disabled && styles.dimmed,
                    ]}
                  >
                    <View style={styles.optionIcon}>
                      <Ionicons
                        name={option.icon}
                        size={26}
                        color={COLORS.primary}
                      />
                    </View>

                    <Text style={styles.optionLabel}>
                      {option.label}
                    </Text>

                    <Ionicons
                      name={
                        selected
                          ? "radio-button-on"
                          : "radio-button-off"
                      }
                      size={27}
                      color={
                        selected ? COLORS.primary : COLORS.border
                      }
                    />
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.preferenceSummary}>
              <Text style={styles.summaryTitle}>
                {selectedOption?.label || "직접 설정한 이동 선호도"}
              </Text>

              <Text style={styles.description}>
                시간 {preferences.timeWeight} · 환승{" "}
                {preferences.transferWeight} · 비용{" "}
                {preferences.costWeight}
              </Text>
            </View>

            <Pressable
              onPress={() => setDetailsOpen((previous) => !previous)}
              accessibilityRole="button"
              accessibilityState={{ expanded: detailsOpen }}
              style={styles.detailsToggle}
            >
              <Text style={styles.detailsToggleText}>
                상세 설정 {detailsOpen ? "닫기" : "열기"}
              </Text>

              <Ionicons
                name={detailsOpen ? "chevron-up" : "chevron-down"}
                size={22}
                color={COLORS.primary}
              />
            </Pressable>

            {detailsOpen ? (
              <View style={styles.detailsCard}>
                <Text style={styles.description}>
                  숫자가 클수록 더 중요하게 반영해요.
                </Text>

                {FIELDS.map((field, index) => {
                  const currentValue = preferences[field.key];

                  return (
                    <View
                      key={field.key}
                      style={[
                        styles.detailField,
                        index > 0 && styles.detailDivider,
                      ]}
                    >
                      <View style={styles.detailHeader}>
                        <Text style={styles.detailLabel}>
                          {field.label}
                        </Text>

                        <View style={styles.levelBadge}>
                          <Text style={styles.levelBadgeText}>
                            {currentValue}단계
                          </Text>
                        </View>
                      </View>

                      <View style={styles.levelRow}>
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Pressable
                            key={value}
                            disabled={disabled}
                            accessibilityRole="button"
                            accessibilityLabel={`${field.label} ${value}단계`}
                            accessibilityState={{
                              selected: currentValue === value,
                              disabled,
                            }}
                            onPress={() =>
                              changePreference(field.key, value)
                            }
                            style={styles.levelButton}
                          >
                            <View
                              style={[
                                styles.levelBar,
                                value <= currentValue &&
                                  styles.levelBarFilled,
                              ]}
                            />

                            <Text
                              style={[
                                styles.levelNumber,
                                value === currentValue &&
                                  styles.levelNumberSelected,
                              ]}
                            >
                              {value}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>

          <Pressable
            disabled={disabled || !departure}
            onPress={() => void saveMyInformation()}
            style={[
              styles.primaryButton,
              (disabled || !departure) && styles.dimmed,
            ]}
          >
            {busy === "save" ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Ionicons
                name="save-outline"
                size={21}
                color={COLORS.white}
              />
            )}

            <Text style={styles.primaryButtonText}>
              {busy === "save" ? "저장 중..." : "저장 후 돌아가기"}
            </Text>
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : null}


        <Pressable
          disabled={disabled}
          onPress={openCandidateList}
          style={[styles.secondaryButton, disabled && styles.dimmed]}
        >
          <Text style={styles.secondaryButtonText}>저장하지 않고 돌아가기</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 18,
    paddingBottom: 48,
    gap: 20,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    minHeight: 44,
  },
  link: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  pageHeader: {
    gap: 8,
    marginBottom: 4,
  },
  pageTitle: {
    color: COLORS.primary,
    fontSize: 23,
    fontWeight: "700",
  },
  description: {
    color: COLORS.secondary,
    fontSize: 14,
    lineHeight: 23,
  },
  card: {
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    gap: 20,
  },
  memberHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 6,
  },
  memberIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },
  memberName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "700",
  },
  section: {
    gap: 12,
  },
  sectionLabel: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  question: {
    color: COLORS.text,
    fontSize: 21,
    lineHeight: 29,
    fontWeight: "700",
    marginBottom: 6,
  },
  searchButton: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    backgroundColor: COLORS.white,
  },
  searchText: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.text,
  },
  placeholder: {
    color: COLORS.secondary,
  },
  helper: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
  },
  map: {
    height: 500,
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 4,
  },
  optionList: {
    gap: 10,
  },
  optionCard: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    backgroundColor: COLORS.white,
  },
  optionCardSelected: {
    backgroundColor: COLORS.selected,
    borderColor: COLORS.primary,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.mint,
  },
  optionLabel: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
  },
  preferenceSummary: {
    marginTop: 8,
    gap: 7,
  },
  summaryTitle: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  detailsToggle: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 4,
  },
  detailsToggleText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  detailsCard: {
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    gap: 18,
  },
  detailField: {
    gap: 12,
  },
  detailDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 20,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  detailLabel: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "700",
  },
  levelBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.mint,
  },
  levelBadgeText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  levelRow: {
    flexDirection: "row",
    gap: 8,
  },
  levelButton: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    gap: 9,
  },
  levelBar: {
    height: 10,
    borderRadius: 6,
    backgroundColor: COLORS.inactive,
  },
  levelBarFilled: {
    backgroundColor: COLORS.primary,
  },
  levelNumber: {
    textAlign: "center",
    fontSize: 13,
    color: COLORS.secondary,
  },
  levelNumberSelected: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  primaryButton: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },
  secondaryButton: {
    minHeight: 56,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  errorBox: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#FFF2EF",
  },
  error: {
    color: COLORS.error,
    fontSize: 14,
    lineHeight: 23,
  },
  dimmed: {
    opacity: 0.45,
  },
});