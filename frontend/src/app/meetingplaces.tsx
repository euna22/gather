import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  createMeetingPlaceApi,
  deleteMeetingPlaceApi,
  getMeetingPlaceApi,
  getMeetingPlacesApi,
  shareSavedPlacesApi,
  updateMeetingPlaceApi,
  type MeetingPlace,
} from "@/api/meeting-places";

import {
  PLACE_CATEGORIES,
  emptyPlaceDraft,
  getPlaceTitle,
  getSavedPlacesApi,
  normalizePlaceUrl,
  type PlaceDraft,
  type SavedPlace,
} from "@/api/saved-places";

import { getConfirmedScheduleApi, type ConfirmedSchedule } from "@/api/meeting-availability";
import { clock } from "@/utils/availability";

import { getVoteResultApi, getVoteStatusApi } from "@/api/region-votes";

import RegionMapPicker from "@/components/region-map-picker";
import type { MapSelection } from "@/utils/map-selection";

import { MeetingComments } from "@/components/meeting-comments";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useMeeting } from "@/hooks/use-my-meetings";

type Mode = "list" | "share" | "detail" | "form";

const C = {
  background: "#F0FAF6",
  white: "#FFFFFF",
  primary: "#124E46",
  mint: "#DDF5ED",
  border: "#D5E8E0",
  text: "#19221E",
  muted: "#68756F",
  error: "#A43737",
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "요청을 처리하지 못했어요.";
}

function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress?: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondaryButton,
        disabled && s.disabled,
        pressed && !disabled && s.pressed,
      ]}
    >
      <Text style={[s.buttonText, secondary && s.secondaryButtonText]}>
        {title}
      </Text>
    </Pressable>
  );
}

type ConfirmedRegionState =
  | { status: "loading" }
  | { status: "pending" }
  | { status: "confirmed"; name: string }
  | { status: "error"; message: string };

function useConfirmedRegion(meetingId: string, reloadKey: number, retryKey: number) {
  const [state, setState] = useState<ConfirmedRegionState>({
    status: "loading",
  });

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setState({ status: "loading" });

      async function load() {
        try {
          const snapshot = await getVoteStatusApi(meetingId, controller.signal);
          if (controller.signal.aborted) return;

          if (snapshot.voteStatus !== "COMPLETED") {
            setState({ status: "pending" });
            return;
          }

          const result = await getVoteResultApi(meetingId, controller.signal);
          const name = result.confirmedRegionName.trim();
          if (!name) throw new Error("확정 지역 정보가 비어 있어요.");
          if (!controller.signal.aborted) {
            setState({ status: "confirmed", name });
          }
        } catch (caught: unknown) {
          if (!controller.signal.aborted) {
            setState({ status: "error", message: messageOf(caught) });
          }
        }
      }

      void load();
      return () => controller.abort();
    }, [meetingId, reloadKey, retryKey]),
  );

  return state;
}

function ConfirmedRegionCard({
  state,
  disabled,
  onRetry,
}: {
  state: ConfirmedRegionState;
  disabled: boolean;
  onRetry: () => void;
}) {
  return (
    <View style={s.regionCard}>
      <View style={s.regionHeading}>
        <Ionicons name="location-outline" size={23} color={C.primary} />
        <Text style={s.regionLabel}>만남 지역</Text>
      </View>

      {state.status === "loading" && (
        <View style={s.regionHeading}>
          <ActivityIndicator color={C.primary} />
          <Text style={s.description}>만남 지역을 확인하고 있어요.</Text>
        </View>
      )}

      {state.status === "confirmed" && (
        <>
          <Text style={s.regionName}>{state.name}</Text>
          <Text style={s.description}>투표로 확정된 만남 지역이에요.</Text>
        </>
      )}

      {state.status === "pending" && (
        <Text style={s.description}>만남 지역이 아직 확정되지 않았어요.</Text>
      )}

      {state.status === "error" && (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            만남 지역을 불러오지 못했어요. {state.message}
          </Text>
          <Button
            title="지역 다시 불러오기"
            secondary
            disabled={disabled}
            onPress={onRetry}
          />
        </>
      )}
    </View>
  );
}

type ConfirmedDateTimeState =
  | { status: "loading" }
  | { status: "pending" }
  | { status: "confirmed"; schedule: ConfirmedSchedule }
  | { status: "error" };

function useConfirmedDateTime(meetingId: string, reloadKey: number, retryKey: number) {
  const [state, setState] = useState<ConfirmedDateTimeState>({ status: "loading" });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setState({ status: "loading" });

      async function load() {
        try {
          const schedule = await getConfirmedScheduleApi(meetingId);
          if (!active) return;
          setState(schedule ? { status: "confirmed", schedule } : { status: "pending" });
        } catch {
          if (active) setState({ status: "error" });
        }
      }

      void load();
      return () => { active = false; };
    }, [meetingId, reloadKey, retryKey]),
  );

  return state;
}

function ConfirmedDateTimeCard({
  state,
  disabled,
  onRetry,
}: {
  state: ConfirmedDateTimeState;
  disabled: boolean;
  onRetry: () => void;
}) {
  return (
    <View style={s.regionCard}>
      <View style={s.regionHeading}>
        <Ionicons name="calendar-outline" size={23} color={C.primary} />
        <Text style={s.regionLabel}>확정된 날짜·시간</Text>
      </View>
      {state.status === "confirmed" ? (
        <Text style={s.regionName}>
          {state.schedule.date} · {clock(state.schedule.startMinute)} ~ {clock(state.schedule.endMinute)}
        </Text>
      ) : state.status === "error" ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>날짜·시간을 불러오지 못했어요.</Text>
          <Button title="날짜·시간 다시 불러오기" secondary disabled={disabled} onPress={onRetry} />
        </>
      ) : (
        <Text style={s.description}>
          {state.status === "loading"
            ? "확정된 날짜·시간을 확인하고 있어요."
            : "날짜·시간이 아직 확정되지 않았어요."}
        </Text>
      )}
    </View>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View style={s.notice}>
      <Ionicons name="information-circle-outline" size={21} color={C.primary} />
      <Text style={s.noticeText}>{text}</Text>
    </View>
  );
}

function Badge({ text }: { text: string }) {
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>{text}</Text>
    </View>
  );
}

export default function MeetingPlacesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    meetingId?: string | string[];
  }>();

  const meetingId = Array.isArray(params.meetingId)
    ? params.meetingId[0]
    : params.meetingId;

  const { user, loading: userLoading, error: userError } = useCurrentUser();

  const {
    meeting,
    loading: meetingLoading,
    error: meetingError,
    reload,
  } = useMeeting(meetingId);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else if (meetingId && /^[1-9]\d*$/.test(meetingId)) {
      router.replace({
        pathname: "/meetingmanage",
        params: { meetingId },
      });
    } else {
      router.replace("/home");
    }
  }

  const loading = userLoading || meetingLoading;

  if (loading || userError || meetingError || !user || !meeting) {
    return (
      <SafeAreaView style={s.container}>
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.pageTitle}>모임 장소 관리</Text>

          <View style={s.card}>
            {loading ? (
              <>
                <ActivityIndicator color={C.primary} />
                <Text style={s.centerText}>
                  사용자와 모임 정보를 확인하고 있어요.
                </Text>
              </>
            ) : (
              <>
                <Text accessibilityRole="alert" style={s.error}>
                  {userError ||
                    meetingError ||
                    "로그인 사용자와 모임 정보를 확인해 주세요."}
                </Text>

                {!userError && user && (
                  <Button title="모임 다시 불러오기" onPress={reload} />
                )}

                <Button title="돌아가기" secondary onPress={goBack} />
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <PlacesContent
      key={`${meeting.id}:${user.userId}`}
      meetingId={meeting.id}
      meetingTitle={meeting.title}
      currentUserId={String(user.userId)}
      onBack={goBack}
    />
  );
}

function PlacesContent({
  meetingId,
  meetingTitle,
  currentUserId,
  onBack,
}: {
  meetingId: string;
  meetingTitle: string;
  currentUserId: string;
  onBack: () => void;
}) {
  const [mode, setMode] = useState<Mode>("list");
  const [places, setPlaces] = useState<MeetingPlace[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<MeetingPlace | null>(null);
  const [draft, setDraft] = useState<PlaceDraft>(emptyPlaceDraft);
  const [mapOpen, setMapOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [shareQuery, setShareQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [commentsBusy, setCommentsBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [regionRetryKey, setRegionRetryKey] = useState(0);
  const [dateRetryKey, setDateRetryKey] = useState(0);
  const region = useConfirmedRegion(meetingId, reloadKey, regionRetryKey);
  const dateTime = useConfirmedDateTime(meetingId, reloadKey, dateRetryKey);
  const hasConfirmedPlan = region.status === "confirmed" && dateTime.status === "confirmed";

  const [deleteOpen, setDeleteOpen] = useState(false);

  const busyRef = useRef(false);
  const commentsBusyRef = useRef(false);
  const alive = useRef(false);
  const actionController = useRef<AbortController | null>(null);

  const locked = busy || commentsBusy;

  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
      actionController.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setLoadError("");

    async function load() {
      try {
        const data = await getMeetingPlacesApi(meetingId, controller.signal);

        if (!controller.signal.aborted && alive.current) {
          setPlaces(data);
        }
      } catch (caught) {
        if (!controller.signal.aborted && alive.current) {
          setLoadError(messageOf(caught));
          setPlaces([]);
        }
      } finally {
        if (!controller.signal.aborted && alive.current) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [meetingId, reloadKey]);

  function handleCommentsBusy(value: boolean) {
    commentsBusyRef.current = value;

    if (alive.current) {
      setCommentsBusy(value);
    }
  }

  function isLocked() {
    return busyRef.current || commentsBusyRef.current;
  }

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (isLocked() || loading) return;

    busyRef.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    const controller = new AbortController();
    actionController.current = controller;

    try {
      await work(controller.signal);
    } catch (caught) {
      if (alive.current && !controller.signal.aborted) {
        setError(messageOf(caught));
      }
    } finally {
      busyRef.current = false;

      if (alive.current) {
        setBusy(false);
      }
    }
  }

  function canApply(signal: AbortSignal) {
    return alive.current && !signal.aborted;
  }

  function upsert(place: MeetingPlace) {
    setPlaces((current) =>
      current.some((item) => item.meetingPlaceId === place.meetingPlaceId)
        ? current.map((item) =>
            item.meetingPlaceId === place.meetingPlaceId ? place : item,
          )
        : [place, ...current],
    );
  }

  function clearMessages() {
    setMapOpen(false);
    setError("");
    setSuccess("");
  }

  function showList() {
    if (isLocked()) return;

    clearMessages();
    setMode("list");
    setSelected(null);
    setDeleteOpen(false);
  }

  function back() {
    if (isLocked()) return;

    clearMessages();

    if (mode === "list") {
      onBack();
    } else if (mode === "form" && selected) {
      setMode("detail");
    } else {
      showList();
    }
  }

  function reloadList() {
    if (isLocked() || loading) return;

    clearMessages();
    setReloadKey((value) => value + 1);
  }

  function openCreate() {
    if (isLocked()) return;

    clearMessages();
    setSelected(null);
    setDraft(emptyPlaceDraft());
    setMode("form");
  }

  function openEdit() {
    if (!selected || selected.userId !== currentUserId || isLocked()) {
      return;
    }

    clearMessages();
    setDraft({
      sourceUrl: selected.sourceUrl,
      name: selected.name,
      region: selected.region,
      category: selected.category,
      memo: selected.memo ?? "",
      latitude: selected.latitude,
      longitude: selected.longitude,
    });
    setMode("form");
  }

  function selectLocation(selection: MapSelection) {
    if (isLocked() || mode !== "form") return;
    const name = selection.regionName.trim();
    if (!name || name.length > 80) {
      setError(
        "선택한 장소 이름은 1~80자여야 해요. 다른 검색 결과를 선택해 주세요.",
      );
      return;
    }
    const region = selection.address.trim() || selection.regionName.trim();
    if (!region || region.length > 120) {
      setError(
        "선택한 위치의 주소는 1~120자여야 해요. 다른 검색 결과를 선택해 주세요.",
      );
      return;
    }
    if (
      !Number.isFinite(selection.latitude) ||
      Math.abs(selection.latitude) > 90 ||
      !Number.isFinite(selection.longitude) ||
      Math.abs(selection.longitude) > 180
    ) {
      setError("지도에서 올바른 위치를 다시 선택해 주세요.");
      return;
    }
    setDraft((current) => ({
      ...current,
      name,
      region,
      latitude: selection.latitude,
      longitude: selection.longitude,
    }));
    setMapOpen(false);
    setError("");
  }

  function changeDraft(field: keyof PlaceDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError("");
  }

  function openDetail(place: MeetingPlace) {
    void run(async (signal) => {
      const fresh = await getMeetingPlaceApi(
        meetingId,
        place.meetingPlaceId,
        signal,
      );

      if (!canApply(signal)) return;

      upsert(fresh);
      setSelected(fresh);
      setMode("detail");
    });
  }

  function openShare() {
    void run(async (signal) => {
      const [mine, currentPlaces] = await Promise.all([
        getSavedPlacesApi(signal),
        getMeetingPlacesApi(meetingId, signal),
      ]);

      if (!canApply(signal)) return;

      setSavedPlaces(mine);
      setPlaces(currentPlaces);
      setSelectedIds([]);
      setShareQuery("");
      setMode("share");
    });
  }

  const sharedIds = new Set(
    places
      .map((place) => place.placeId)
      .filter((value): value is string => value !== null),
  );

  function toggleSaved(id: string) {
    if (isLocked() || sharedIds.has(id)) return;

    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  function confirmShare() {
    void run(async (signal) => {
      const added = await shareSavedPlacesApi(meetingId, selectedIds);

      if (!canApply(signal)) return;

      setPlaces((current) => {
        const addedIds = new Set(added.map((item) => item.meetingPlaceId));

        return [
          ...added,
          ...current.filter((item) => !addedIds.has(item.meetingPlaceId)),
        ];
      });

      setSelectedIds([]);
      setQuery("");
      setMode("list");
      setSuccess(`${added.length}개 장소를 모임에 공유했어요.`);
    });
  }

  function savePlace() {
    if (mapOpen || isLocked()) return;
    if (selected && selected.userId !== currentUserId) {
      setError("내가 등록한 장소만 수정할 수 있어요.");
      return;
    }

    void run(async (signal) => {
      const result = selected
        ? await updateMeetingPlaceApi(meetingId, selected.meetingPlaceId, draft)
        : await createMeetingPlaceApi(meetingId, draft);

      if (!canApply(signal)) return;

      upsert(result);
      setSelected(result);
      setMode("detail");
      setQuery("");
      setSuccess(
        selected ? "장소 정보를 수정했어요." : "모임에 장소를 등록했어요.",
      );
    });
  }

  function askDelete() {
    if (!selected || selected.userId !== currentUserId || isLocked()) {
      return;
    }

    clearMessages();
    setDeleteOpen(true);
  }

  function confirmDelete() {
    if (!selected || selected.userId !== currentUserId) return;

    const placeId = selected.meetingPlaceId;

    void run(async (signal) => {
      await deleteMeetingPlaceApi(meetingId, placeId);

      if (!canApply(signal)) return;

      setPlaces((current) =>
        current.filter((item) => item.meetingPlaceId !== placeId),
      );
      setDeleteOpen(false);
      setSelected(null);
      setMode("list");
      setSuccess("모임에서 장소를 삭제했어요.");
    });
  }

  function closeDelete() {
    if (isLocked()) return;

    setDeleteOpen(false);
    setError("");
  }

  function openUrl(place: MeetingPlace) {
    void run(async () => {
      const url = normalizePlaceUrl(place.sourceUrl);

      if (!url) throw new Error("등록된 원문 링크가 없어요.");

      await Linking.openURL(url);
    });
  }

  function matches(place: PlaceDraft, search: string) {
    const word = search.trim().toLocaleLowerCase();

    return [
      getPlaceTitle(place),
      place.name,
      place.region,
      place.category,
      place.sourceUrl,
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(word);
  }

  const visiblePlaces = places.filter((place) => matches(place, query));
  const visibleSaved = savedPlaces.filter((place) =>
    matches(place, shareQuery),
  );
  const categories = [
    ...new Set<string>([...PLACE_CATEGORIES, draft.category]),
  ];

  const title =
    mode === "list"
      ? "모임 일정 확정"
      : mode === "share"
        ? "관심 장소에서 가져오기"
        : mode === "detail"
          ? "모임 장소 상세"
          : selected
            ? "모임 장소 수정"
            : "모임 장소 직접 추가";

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              disabled={locked}
              onPress={back}
              style={[s.iconButton, locked && s.disabled]}
            >
              <Ionicons name="chevron-back" size={24} color={C.primary} />
            </Pressable>

            <Text style={s.headerTitle}>{title}</Text>

            {mode === "list" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="모임 장소 새로고침"
                disabled={locked || loading}
                onPress={reloadList}
                style={[s.iconButton, (locked || loading) && s.disabled]}
              >
                <Ionicons name="refresh-outline" size={23} color={C.primary} />
              </Pressable>
            ) : (
              <View style={s.iconButton} />
            )}
          </View>

          <Text style={s.meetingTitle}>{meetingTitle}</Text>

          {(mode === "list" || mode === "share") && (
            <>
              <ConfirmedDateTimeCard
                state={dateTime}
                disabled={locked}
                onRetry={() => setDateRetryKey((value) => value + 1)}
              />
              <ConfirmedRegionCard
                state={region}
                disabled={locked}
                onRetry={() => setRegionRetryKey((value) => value + 1)}
              />
            </>
          )}

          {!!success && (
            <View style={s.successBox}>
              <Text style={s.successText}>{success}</Text>
            </View>
          )}

          {!!error && !deleteOpen && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}

          {busy && (
            <View style={s.progress}>
              <ActivityIndicator color={C.primary} />
              <Text style={s.description}>처리 중이에요.</Text>
            </View>
          )}

          {mode === "list" && (
            <>
              {loading ? (
                <View style={s.empty}>
                  <ActivityIndicator color={C.primary} />
                  <Text style={s.centerText}>
                    모임 장소를 불러오는 중이에요.
                  </Text>
                </View>
              ) : loadError ? (
                <View style={s.card}>
                  <Text accessibilityRole="alert" style={s.error}>
                    {loadError}
                  </Text>
                  <Button
                    title="다시 불러오기"
                    onPress={reloadList}
                    disabled={locked}
                  />
                </View>
              ) : (
                <>
                  <Notice text="함께 가고 싶은 장소를 모아보세요. 내 관심 장소에서 가져오거나 이 모임에 직접 등록할 수 있어요." />

                  <Button
                    title="내 관심 장소에서 가져오기"
                    onPress={openShare}
                    disabled={locked}
                  />
                  <Button
                    title="＋ 모임에 장소 직접 추가"
                    onPress={openCreate}
                    secondary
                    disabled={locked}
                  />

                  <Text style={s.sectionTitle}>
                    등록된 장소 {places.length}개
                  </Text>

                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    accessibilityLabel="모임 장소 검색"
                    placeholder="장소명, 지역, 카테고리 검색"
                    placeholderTextColor={C.muted}
                    style={s.input}
                  />

                  {visiblePlaces.length === 0 ? (
                    <View style={s.empty}>
                      <Ionicons
                        name="storefront-outline"
                        size={36}
                        color={C.primary}
                      />
                      <Text style={s.emptyTitle}>
                        {places.length
                          ? "검색 결과가 없어요."
                          : "아직 등록한 장소가 없어요."}
                      </Text>
                      <Text style={s.centerText}>
                        {places.length
                          ? "다른 검색어로 확인해 보세요."
                          : "함께 방문하고 싶은 장소를 추가해 보세요."}
                      </Text>
                    </View>
                  ) : (
                    visiblePlaces.map((place) => (
                      <Pressable
                        key={place.meetingPlaceId}
                        accessibilityRole="button"
                        disabled={locked}
                        onPress={() => openDetail(place)}
                        style={({ pressed }) => [s.card, pressed && s.pressed]}
                      >
                        <View style={s.between}>
                          <Badge text={place.category} />
                          <Text style={s.smallText}>
                            {place.userId === currentUserId
                              ? "내가 등록"
                              : "참여자가 등록"}
                          </Text>
                        </View>

                        <Text style={s.cardTitle}>{getPlaceTitle(place)}</Text>
                        <Text style={s.description}>
                          {place.region || "지역 미입력"}
                        </Text>

                        <View style={[s.between, s.cardFooter]}>
                          <Text style={s.smallText}>
                            {place.placeId
                              ? "관심 장소에서 공유"
                              : "모임에 직접 추가"}
                          </Text>
                          <Text style={s.linkText}>상세 보기 ›</Text>
                        </View>
                      </Pressable>
                    ))
                  )}
                </>
              )}
              <Button title="모임 일정 확정" disabled />
              <Text style={s.description}>
                {hasConfirmedPlan
                  ? "현재 모임을 최종 확정할 수 없어요."
                  : region.status === "error" || dateTime.status === "error"
                    ? "만남 지역과 날짜·시간을 다시 불러와 주세요."
                    : region.status === "loading" || dateTime.status === "loading"
                      ? "만남 지역과 날짜·시간의 확정 여부를 확인하고 있어요."
                      : "만남 지역과 날짜·시간을 모두 확정해 주세요."}
              </Text>
            </>
          )}

          {mode === "share" && (
            <>
              <Notice text="공유할 장소를 여러 개 선택할 수 있어요. 이미 이 모임에 공유한 장소는 다시 선택할 수 없어요." />

              <TextInput
                value={shareQuery}
                onChangeText={setShareQuery}
                accessibilityLabel="내 관심 장소 검색"
                placeholder="내 관심 장소 검색"
                placeholderTextColor={C.muted}
                style={[s.input, s.topSpace]}
              />

              {savedPlaces.length === 0 ? (
                <View style={s.empty}>
                  <Text style={s.emptyTitle}>저장한 관심 장소가 없어요.</Text>
                  <Text style={s.centerText}>
                    홈의 관심 장소에서 먼저 저장하거나, 모임에 장소를 직접
                    추가해 주세요.
                  </Text>
                </View>
              ) : visibleSaved.length === 0 ? (
                <View style={s.empty}>
                  <Text style={s.centerText}>검색 결과가 없어요.</Text>
                </View>
              ) : (
                visibleSaved.map((place) => {
                  const alreadyShared = sharedIds.has(place.id);
                  const checked = selectedIds.includes(place.id);

                  return (
                    <Pressable
                      key={place.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked,
                        disabled: locked || alreadyShared,
                      }}
                      disabled={locked || alreadyShared}
                      onPress={() => toggleSaved(place.id)}
                      style={[
                        s.card,
                        checked && s.selectedCard,
                        alreadyShared && s.disabled,
                      ]}
                    >
                      <View style={s.between}>
                        <Badge text={place.category} />
                        {alreadyShared ? (
                          <Text style={s.linkText}>공유됨</Text>
                        ) : (
                          <Ionicons
                            name={checked ? "checkbox" : "square-outline"}
                            size={24}
                            color={C.primary}
                          />
                        )}
                      </View>

                      <Text style={s.cardTitle}>{getPlaceTitle(place)}</Text>
                      <Text style={s.description}>
                        {place.region || "지역 미입력"}
                      </Text>
                    </Pressable>
                  );
                })
              )}

              <Button
                title={
                  busy
                    ? "공유 중..."
                    : `선택한 ${selectedIds.length}개 장소 공유`
                }
                disabled={locked || selectedIds.length === 0}
                onPress={confirmShare}
              />
              <Button
                title="취소하고 돌아가기"
                secondary
                disabled={locked}
                onPress={showList}
              />
            </>
          )}

          {mode === "detail" && selected && (
            <>
              <View style={s.hero}>
                <View style={s.largeIcon}>
                  <Ionicons
                    name="storefront-outline"
                    size={34}
                    color={C.primary}
                  />
                </View>
                <Badge text={selected.category} />
                <Text style={s.heroTitle}>{getPlaceTitle(selected)}</Text>
                <Text style={s.centerText}>
                  {selected.userId === currentUserId
                    ? "내가 등록한 장소"
                    : "다른 참여자가 등록한 장소"}
                </Text>
              </View>

              <View style={s.card}>
                <Text style={s.label}>지역 및 위치</Text>
                <Text style={s.description}>
                  {selected.region || "지역 미입력"}
                </Text>

                <Text style={[s.label, s.topSpace]}>모임 장소 메모</Text>
                <Text selectable style={s.description}>
                  {selected.memo || "등록된 메모가 없어요."}
                </Text>

                <Text style={[s.label, s.topSpace]}>등록 방식</Text>
                <Text style={s.description}>
                  {selected.placeId
                    ? "개인 관심 장소에서 공유"
                    : "모임에 직접 등록"}
                </Text>

                <Text style={[s.label, s.topSpace]}>원문 URL</Text>
                <Text selectable style={s.description}>
                  {selected.sourceUrl || "등록된 링크가 없어요."}
                </Text>
              </View>

              {selected.placeId && (
                <Notice text="공유한 시점의 장소 정보예요. 이 모임에서 내용을 수정해도 개인 관심 장소의 정보는 바뀌지 않아요." />
              )}

              <Button
                title="원문 링크 열기"
                secondary
                disabled={locked || !selected.sourceUrl}
                onPress={() => openUrl(selected)}
              />

              {selected.userId === currentUserId ? (
                <>
                  <Button
                    title="장소 정보 수정"
                    disabled={locked}
                    onPress={openEdit}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={locked}
                    onPress={askDelete}
                    style={[s.deleteButton, locked && s.disabled]}
                  >
                    <Text style={s.deleteText}>모임에서 장소 삭제</Text>
                  </Pressable>
                </>
              ) : (
                <Notice text="장소를 등록하거나 공유한 사람만 수정·삭제할 수 있어요." />
              )}

              <MeetingComments
                key={`${meetingId}:${selected.meetingPlaceId}:${currentUserId}`}
                meetingId={meetingId}
                meetingPlaceId={selected.meetingPlaceId}
                currentUserId={currentUserId}
                disabled={busy || deleteOpen}
                onBusyChange={handleCommentsBusy}
              />

              <Button
                title="모임 장소 목록으로"
                secondary
                disabled={locked}
                onPress={showList}
              />
            </>
          )}

          {mode === "form" && (
            <>
              <Text style={s.fieldLabel}>원문 URL</Text>
              <TextInput
                value={draft.sourceUrl}
                editable={!locked}
                onChangeText={(value) => changeDraft("sourceUrl", value)}
                accessibilityLabel="원문 URL"
                placeholder="https:// 또는 공유 링크 붙여넣기"
                placeholderTextColor={C.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={s.input}
              />

              <Text style={s.fieldLabel}>장소 검색 및 선택</Text>
              <View style={s.card}>
                <Text style={s.cardTitle}>
                  {draft.name || "저장할 장소를 지도에서 선택해 주세요."}
                </Text>
                {!!draft.region && (
                  <Text style={s.description}>{draft.region}</Text>
                )}
                <Text style={s.description}>
                  지도에서 장소 이름을 검색하고 결과를 선택하면 이름과 주소가
                  함께 채워져요.
                </Text>
                <Button
                  title={
                    mapOpen
                      ? "지도 닫기"
                      : draft.latitude != null && draft.longitude != null
                        ? "다른 장소 선택"
                        : "지도에서 장소 검색"
                  }
                  secondary
                  disabled={locked}
                  onPress={() => setMapOpen((value) => !value)}
                />
              </View>
              {mapOpen && (
                <>
                  <RegionMapPicker onSelect={selectLocation} />
                  <Text style={s.description}>
                    선택하지 않고 지도를 닫으면 기존 장소 정보가 유지돼요.
                  </Text>
                </>
              )}

              <Text style={s.fieldLabel}>카테고리</Text>
              <View style={s.chips}>
                {categories.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: draft.category === item,
                      disabled: locked,
                    }}
                    disabled={locked}
                    onPress={() => changeDraft("category", item)}
                    style={[s.chip, draft.category === item && s.selectedChip]}
                  >
                    <Text
                      style={[
                        s.chipText,
                        draft.category === item && s.selectedChipText,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={s.fieldLabel}>모임 장소 메모</Text>
              <TextInput
                value={draft.memo ?? ""}
                editable={!locked}
                onChangeText={(value) => changeDraft("memo", value)}
                accessibilityLabel="모임 장소 메모"
                placeholder="예: 예약 필요, 함께 가고 싶은 이유"
                placeholderTextColor={C.muted}
                multiline
                maxLength={255}
                textAlignVertical="top"
                style={[s.input, { minHeight: 130 }]}
              />
              <Text style={s.description}>
                {(draft.memo ?? "").length}/255자 · 모임 참여자에게 함께 보여요.
              </Text>

              <Notice
                text={
                  selected
                    ? "이 모임에 등록된 장소 정보를 수정해요. 지도에서 장소를 선택하거나 원문 URL을 입력해 주세요."
                    : "이 모임에만 장소를 등록해요. 개인 관심 장소에는 추가되지 않아요. 지도에서 장소를 선택하거나 원문 URL을 입력해 주세요."
                }
              />

              <Button
                title={
                  busy
                    ? "저장 중..."
                    : selected
                      ? "변경 내용 저장"
                      : "모임에 장소 등록"
                }
                disabled={locked || mapOpen}
                onPress={savePlace}
              />
              <Button
                title="취소하고 돌아가기"
                secondary
                disabled={locked}
                onPress={back}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={deleteOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDelete}
      >
        <View style={s.overlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>모임에서 이 장소를 삭제할까요?</Text>
            <Text style={s.description}>
              {selected ? getPlaceTitle(selected) : ""}
            </Text>
            <Text style={s.description}>
              개인 관심 장소에 저장한 원본은 유지돼요.
            </Text>

            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}

            <Button
              title={busy ? "삭제 중..." : "삭제하기"}
              disabled={locked}
              onPress={confirmDelete}
            />
            <Button
              title="취소"
              secondary
              disabled={locked}
              onPress={closeDelete}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  flex: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 36,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    lineHeight: 29,
    fontWeight: "700",
    textAlign: "center",
    color: C.primary,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
    color: C.primary,
    marginBottom: 16,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  meetingTitle: {
    marginBottom: 10,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    color: C.muted,
  },
  regionCard: {
    padding: 18,
    marginTop: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.mint,
  },
  regionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  regionLabel: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    color: C.primary,
  },
  regionName: {
    marginTop: 12,
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "700",
    color: C.primary,
  },
  sectionTitle: {
    marginTop: 28,
    marginBottom: 14,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    color: C.text,
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  card: {
    padding: 18,
    marginTop: 14,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.white,
  },
  selectedCard: {
    borderColor: C.primary,
    backgroundColor: "#EAF7F1",
  },
  cardTitle: {
    marginTop: 12,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: C.text,
  },
  cardFooter: { marginTop: 16 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: C.mint,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "700",
    color: C.primary,
  },
  smallText: { fontSize: 11, lineHeight: 18, color: C.muted },
  linkText: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "700",
    color: C.primary,
  },
  label: {
    fontSize: 13,
    lineHeight: 21,
    fontWeight: "700",
    color: C.text,
  },
  description: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 21,
    color: C.muted,
  },
  centerText: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 21,
    color: C.muted,
    textAlign: "center",
  },
  topSpace: { marginTop: 18 },
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.white,
    fontSize: 14,
    color: C.text,
  },
  fieldLabel: {
    marginTop: 20,
    marginBottom: 9,
    fontSize: 13,
    lineHeight: 21,
    fontWeight: "700",
    color: C.text,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.white,
  },
  selectedChip: { borderColor: C.primary, backgroundColor: C.mint },
  chipText: { fontSize: 12, lineHeight: 18, color: C.muted },
  selectedChipText: { fontWeight: "700", color: C.primary },
  button: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: C.primary,
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
    color: C.white,
  },
  secondaryButton: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  secondaryButtonText: { color: C.primary },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    backgroundColor: "#F5F8F6",
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 20,
    color: C.muted,
  },
  empty: {
    alignItems: "center",
    padding: 24,
    marginTop: 18,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.white,
  },
  emptyTitle: {
    marginTop: 14,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    color: C.text,
  },
  progress: { alignItems: "center", paddingVertical: 12 },
  error: {
    marginVertical: 12,
    fontSize: 13,
    lineHeight: 21,
    color: C.error,
  },
  successBox: {
    padding: 14,
    marginVertical: 10,
    borderRadius: 14,
    backgroundColor: C.mint,
  },
  successText: { fontSize: 13, lineHeight: 21, color: C.primary },
  hero: { alignItems: "center", gap: 14, paddingVertical: 24 },
  heroTitle: {
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
    color: C.primary,
  },
  largeIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.mint,
  },
  deleteButton: {
    minHeight: 48,
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: C.error,
  },
  overlay: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    padding: 22,
    borderRadius: 22,
    backgroundColor: C.white,
  },
  modalTitle: {
    fontSize: 19,
    lineHeight: 28,
    fontWeight: "700",
    color: C.text,
  },
});