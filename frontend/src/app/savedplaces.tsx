import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import {
  useCallback,
  useRef,
  useState,
  type ComponentProps,
} from "react";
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
  PLACE_CATEGORIES,
  createSavedPlaceApi,
  deleteSavedPlaceApi,
  emptyPlaceDraft,
  getPlaceTitle,
  getSavedPlaceApi,
  getSavedPlacesApi,
  normalizePlaceUrl,
  updateSavedPlaceApi,
  type PlaceDraft,
  type SavedPlace,
} from "@/api/saved-places";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Screen =
  | { type: "list" }
  | { type: "create" }
  | {
      type: "detail" | "edit" | "saved";
      place: SavedPlace;
    };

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

const TITLES: Record<Screen["type"], string> = {
  list: "내 관심 장소",
  create: "관심 장소 저장",
  detail: "관심 장소 상세",
  edit: "관심 장소 수정",
  saved: "저장 완료",
};

function messageOf(error: unknown) {
  return error instanceof Error
    ? error.message
    : "요청을 처리하지 못했어요.";
}

function categoryIcon(category: string): IconName {
  switch (category) {
    case "음식점":
      return "restaurant-outline";
    case "카페":
      return "cafe-outline";
    case "놀거리":
      return "ticket-outline";
    case "쇼핑":
      return "bag-outline";
    case "기타":
      return "location-outline";
    default:
      return "bookmark-outline";
  }
}

function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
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
        pressed && s.pressed,
      ]}
    >
      <Text
        style={[
          s.buttonText,
          secondary && s.secondaryButtonText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View style={s.notice}>
      <Ionicons
        name="information-circle-outline"
        size={21}
        color={C.primary}
      />
      <Text style={s.noticeText}>{text}</Text>
    </View>
  );
}

function Badge({ category }: { category: string }) {
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>{category}</Text>
    </View>
  );
}

function DetailRow({
  title,
  value,
  icon,
}: {
  title: string;
  value: string;
  icon: IconName;
}) {
  return (
    <View style={s.detailRow}>
      <View style={s.smallIcon}>
        <Ionicons name={icon} size={22} color={C.primary} />
      </View>

      <View style={s.flex}>
        <Text style={s.label}>{title}</Text>
        <Text style={s.description}>{value}</Text>
      </View>
    </View>
  );
}

export default function SavedPlacesScreen() {
  const router = useRouter();

  const [screen, setScreen] = useState<Screen>({
    type: "list",
  });
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("전체");
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const busyRef = useRef(false);
  const active = useRef(false);
  const session = useRef(0);
  const readController = useRef<AbortController | null>(null);

  const selectedPlace =
    "place" in screen ? screen.place : null;

  const loadList = useCallback(async () => {
    if (busyRef.current) return;

    readController.current?.abort();

    const controller = new AbortController();
    readController.current = controller;

    setLoading(true);
    setLoadError("");

    try {
      const data = await getSavedPlacesApi(controller.signal);

      if (!controller.signal.aborted && active.current) {
        setPlaces(data);
      }
    } catch (caught) {
      if (!controller.signal.aborted && active.current) {
        setPlaces([]);
        setLoadError(messageOf(caught));
      }
    } finally {
      if (!controller.signal.aborted && active.current) {
        setLoading(false);
      }
    }
  }, []);

  // 화면에 들어올 때 로그인한 사용자의 목록을 다시 조회합니다.
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      session.current += 1;

      setScreen({ type: "list" });
      setPlaces([]);
      setError("");
      setDeleteOpen(false);
      setBusy(busyRef.current);

      void loadList();

      return () => {
        active.current = false;
        session.current += 1;
        readController.current?.abort();
      };
    }, [loadList]),
  );

  // 서버에 다른 카테고리가 저장되어 있어도 표시하고 유지합니다.
  const filters = [
    "전체",
    ...new Set<string>([
      ...PLACE_CATEGORIES,
      ...places.map((place) => place.category),
    ]),
  ];

  const word = query.trim().toLocaleLowerCase();

  const filtered = places.filter(
    (place) =>
      (category === "전체" || place.category === category) &&
      [
        place.name,
        place.region,
        place.category,
        place.sourceUrl,
        getPlaceTitle(place),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(word),
  );

  function showList(clearFilters = false) {
    if (clearFilters) {
      setQuery("");
      setCategory("전체");
    }

    setError("");
    setScreen({ type: "list" });
  }

  function goBack() {
    if (busyRef.current) return;

    if (screen.type === "list") {
      router.replace("/home");
    } else if (screen.type === "edit") {
      setScreen({
        type: "detail",
        place: screen.place,
      });
    } else {
      showList();
    }
  }

  function upsert(place: SavedPlace) {
    setPlaces((current) =>
      current.some((item) => item.id === place.id)
        ? current.map((item) =>
            item.id === place.id ? place : item,
          )
        : [place, ...current],
    );
  }

  async function openDetail(id: string) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");

    const version = session.current;

    readController.current?.abort();

    const controller = new AbortController();
    readController.current = controller;

    try {
      const place = await getSavedPlaceApi(
        id,
        controller.signal,
      );

      if (
        active.current &&
        session.current === version &&
        !controller.signal.aborted
      ) {
        upsert(place);
        setScreen({ type: "detail", place });
      }
    } catch (caught) {
      if (
        active.current &&
        session.current === version &&
        !controller.signal.aborted
      ) {
        setError(messageOf(caught));
      }
    } finally {
      busyRef.current = false;

      if (active.current) {
        setBusy(false);

        if (session.current !== version) {
          void loadList();
        }
      }
    }
  }

  async function savePlace(
    draft: PlaceDraft,
    id?: string,
  ) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);

    const version = session.current;

    try {
      const place = id
        ? await updateSavedPlaceApi(id, draft)
        : await createSavedPlaceApi(draft);

      if (
        active.current &&
        session.current === version
      ) {
        upsert(place);

        setScreen({
          type: id ? "detail" : "saved",
          place,
        });
      }
    } finally {
      busyRef.current = false;

      if (active.current) {
        setBusy(false);

        if (session.current !== version) {
          void loadList();
        }
      }
    }
  }

  async function confirmDelete() {
    if (!selectedPlace || busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setDeleteError("");

    const version = session.current;
    const id = selectedPlace.id;

    try {
      await deleteSavedPlaceApi(id);

      if (
        active.current &&
        session.current === version
      ) {
        setPlaces((current) =>
          current.filter((place) => place.id !== id),
        );

        setDeleteOpen(false);
        showList();
      }
    } catch (caught) {
      if (
        active.current &&
        session.current === version
      ) {
        setDeleteError(messageOf(caught));
      }
    } finally {
      busyRef.current = false;

      if (active.current) {
        setBusy(false);

        if (session.current !== version) {
          void loadList();
        }
      }
    }
  }

  async function openSource(place: SavedPlace) {
    setError("");

    try {
      const url = normalizePlaceUrl(place.sourceUrl);

      if (!url) {
        throw new Error("등록된 원문 URL이 없어요.");
      }

      await Linking.openURL(url);
    } catch (caught) {
      if (active.current) {
        setError(messageOf(caught));
      }
    }
  }

  function closeDelete() {
    if (busyRef.current) return;

    setDeleteOpen(false);
    setDeleteError("");
  }

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={
          Platform.OS === "ios" ? "padding" : undefined
        }
      >
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              disabled={busy}
              onPress={goBack}
              style={[
                s.iconButton,
                busy && s.disabled,
              ]}
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color={C.primary}
              />
            </Pressable>

            <Text style={s.headerTitle}>
              {TITLES[screen.type]}
            </Text>

            {screen.type === "list" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="관심 장소 추가"
                disabled={
                  busy || loading || !!loadError
                }
                onPress={() => {
                  setError("");
                  setScreen({ type: "create" });
                }}
                style={[
                  s.iconButton,
                  (busy || loading || !!loadError) &&
                    s.disabled,
                ]}
              >
                <Ionicons
                  name="add"
                  size={27}
                  color={C.primary}
                />
              </Pressable>
            ) : (
              <View style={s.iconButton} />
            )}
          </View>

          {!!error && (
            <Text
              accessibilityRole="alert"
              style={s.error}
            >
              {error}
            </Text>
          )}

          {/* 관심 장소 목록 */}
          {screen.type === "list" && (
            <>
              <View style={s.between}>
                <View>
                  <Text style={s.eyebrow}>
                    나만의 관심 장소 보관함
                  </Text>

                  <Text style={s.sectionTitle}>
                    {loading || loadError
                      ? "관심 장소"
                      : `전체 ${places.length}개`}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="목록 새로고침"
                  disabled={busy || loading}
                  onPress={() => void loadList()}
                  style={[
                    s.iconButton,
                    (busy || loading) && s.disabled,
                  ]}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={23}
                    color={C.primary}
                  />
                </Pressable>
              </View>

              {loading ? (
                <View style={s.empty}>
                  <ActivityIndicator
                    color={C.primary}
                  />
                  <Text style={s.centerText}>
                    관심 장소를 불러오는 중이에요.
                  </Text>
                </View>
              ) : loadError ? (
                <View style={s.card}>
                  <Text
                    accessibilityRole="alert"
                    style={s.error}
                  >
                    {loadError}
                  </Text>

                  <Button
                    title="다시 불러오기"
                    disabled={busy}
                    onPress={() => void loadList()}
                  />
                </View>
              ) : (
                <>
                  <Button
                    title="＋ 새 관심 장소 추가"
                    disabled={busy}
                    onPress={() => {
                      setError("");
                      setScreen({ type: "create" });
                    }}
                  />

                  <View style={s.searchBox}>
                    <Ionicons
                      name="search-outline"
                      size={20}
                      color={C.muted}
                    />

                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      accessibilityLabel="관심 장소 검색"
                      placeholder="장소명, 지역, 카테고리 검색"
                      placeholderTextColor={C.muted}
                      style={s.searchInput}
                    />

                    {!!query && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="검색어 지우기"
                        onPress={() => setQuery("")}
                        style={s.clearButton}
                      >
                        <Ionicons
                          name="close-circle"
                          size={19}
                          color={C.muted}
                        />
                      </Pressable>
                    )}
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={s.filters}
                  >
                    {filters.map((item) => (
                      <Pressable
                        key={item}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: category === item,
                        }}
                        onPress={() =>
                          setCategory(item)
                        }
                        style={[
                          s.chip,
                          category === item &&
                            s.selectedChip,
                        ]}
                      >
                        <Text
                          style={[
                            s.chipText,
                            category === item &&
                              s.selectedChipText,
                          ]}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {busy && (
                    <ActivityIndicator
                      color={C.primary}
                      style={s.progress}
                    />
                  )}

                  {(!!word ||
                    category !== "전체") && (
                    <Text style={s.description}>
                      검색 결과 {filtered.length}개
                    </Text>
                  )}

                  {filtered.length === 0 ? (
                    <View style={s.empty}>
                      <Ionicons
                        name={
                          places.length
                            ? "search-outline"
                            : "bookmark-outline"
                        }
                        size={34}
                        color={C.primary}
                      />

                      <Text style={s.emptyTitle}>
                        {places.length
                          ? "검색 결과가 없어요."
                          : "아직 저장한 관심 장소가 없어요."}
                      </Text>

                      <Text style={s.centerText}>
                        {places.length
                          ? "검색어나 카테고리를 변경해 보세요."
                          : "가고 싶은 장소나 링크를 저장해 보세요."}
                      </Text>

                      {!!places.length && (
                        <Button
                          title="검색 조건 초기화"
                          secondary
                          onPress={() => {
                            setQuery("");
                            setCategory("전체");
                          }}
                        />
                      )}
                    </View>
                  ) : (
                    filtered.map((place) => (
                      <View
                        key={place.id}
                        style={s.card}
                      >
                        <Pressable
                          accessibilityRole="button"
                          disabled={busy}
                          accessibilityLabel={`${getPlaceTitle(place)} 상세 보기`}
                          onPress={() =>
                            void openDetail(place.id)
                          }
                        >
                          <View style={s.between}>
                            <Badge
                              category={place.category}
                            />
                            <Text style={s.hint}>
                              상세 보기 ›
                            </Text>
                          </View>

                          <Text style={s.cardTitle}>
                            {getPlaceTitle(place)}
                          </Text>

                          <Text style={s.description}>
                            ⌖{" "}
                            {place.region ||
                              "지역 미입력"}
                          </Text>
                        </Pressable>

                        {!!place.sourceUrl && (
                          <Pressable
                            accessibilityRole="link"
                            disabled={busy}
                            onPress={() =>
                              void openSource(place)
                            }
                            style={s.linkRow}
                          >
                            <Ionicons
                              name="link-outline"
                              size={18}
                              color={C.primary}
                            />
                            <Text style={s.linkText}>
                              원문 링크 열기
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    ))
                  )}
                </>
              )}
            </>
          )}

          {/* 새 장소 등록 */}
          {screen.type === "create" && (
            <PlaceForm
              key="create"
              initial={emptyPlaceDraft()}
              editing={false}
              busy={busy}
              onSubmit={(draft) => savePlace(draft)}
              onCancel={() => showList()}
            />
          )}

          {/* 저장 완료 */}
          {screen.type === "saved" && (
            <>
              <View style={s.hero}>
                <View style={s.successIcon}>
                  <Ionicons
                    name="checkmark"
                    size={36}
                    color={C.white}
                  />
                </View>

                <Text style={s.heroTitle}>
                  관심 장소로 저장했어요
                </Text>

                <Text style={s.centerText}>
                  모임을 만들지 않아도 검색하고 관리할 수 있어요.
                </Text>
              </View>

              <View style={s.card}>
                <Badge
                  category={screen.place.category}
                />
                <Text style={s.cardTitle}>
                  {getPlaceTitle(screen.place)}
                </Text>
                <Text style={s.description}>
                  {screen.place.region || "지역 미입력"}
                </Text>
              </View>

              <Notice text="게시물이나 위치를 자동 분석하지 않아요. 입력한 정보와 원문 URL을 저장해요." />

              <Button
                title="내 관심 장소 보기"
                onPress={() => showList(true)}
              />

              <Button
                title="정보 다시 입력하기"
                secondary
                onPress={() =>
                  setScreen({
                    type: "edit",
                    place: screen.place,
                  })
                }
              />
            </>
          )}

          {/* 상세 조회 */}
          {screen.type === "detail" && (
            <>
              <View style={s.hero}>
                <View style={s.largeIcon}>
                  <Ionicons
                    name={categoryIcon(
                      screen.place.category,
                    )}
                    size={32}
                    color={C.primary}
                  />
                </View>

                <Badge
                  category={screen.place.category}
                />

                <Text style={s.heroTitle}>
                  {getPlaceTitle(screen.place)}
                </Text>
              </View>

              <View style={s.card}>
                <DetailRow
                  title="지역 및 위치"
                  value={
                    screen.place.region ||
                    "아직 입력하지 않았어요."
                  }
                  icon="map-outline"
                />

                <DetailRow
                  title="카테고리"
                  value={screen.place.category}
                  icon="storefront-outline"
                />

                <DetailRow
                  title="개인 메모"
                  value="메모 기능은 준비 중이에요."
                  icon="chatbubble-outline"
                />
              </View>

              {!!screen.place.sourceUrl && (
                <View style={s.urlCard}>
                  <Text style={s.label}>원문 URL</Text>
                  <Text selectable style={s.urlText}>
                    {screen.place.sourceUrl}
                  </Text>
                </View>
              )}

              <Button
                title={
                  screen.place.sourceUrl
                    ? "원문 링크 열기"
                    : "등록된 원문 링크가 없어요"
                }
                secondary
                disabled={
                  busy || !screen.place.sourceUrl
                }
                onPress={() =>
                  void openSource(screen.place)
                }
              />

              <Button
                title="장소 정보 수정"
                disabled={busy}
                onPress={() => {
                  setError("");
                  setScreen({
                    type: "edit",
                    place: screen.place,
                  });
                }}
              />

              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={s.deleteButton}
                onPress={() => {
                  setDeleteError("");
                  setDeleteOpen(true);
                }}
              >
                <Text style={s.deleteText}>
                  저장 항목 삭제
                </Text>
              </Pressable>
            </>
          )}

          {/* 수정 */}
          {screen.type === "edit" && (
            <PlaceForm
              key={`edit-${screen.place.id}`}
              initial={screen.place}
              editing
              busy={busy}
              onSubmit={(draft) =>
                savePlace(draft, screen.place.id)
              }
              onCancel={() =>
                setScreen({
                  type: "detail",
                  place: screen.place,
                })
              }
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 하단 메뉴 */}
      {screen.type === "list" && (
        <View style={s.bottomNav}>
          <View style={s.navContent}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              disabled={busy}
              onPress={() => router.replace("/home")}
              style={s.navItem}
            >
              <Ionicons
                name="home-outline"
                size={23}
                color={C.muted}
              />
              <Text style={s.navText}>홈</Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
              disabled={busy}
              onPress={() => showList()}
              style={s.navItem}
            >
              <Ionicons
                name="storefront"
                size={23}
                color={C.primary}
              />
              <Text style={s.activeNavText}>
                관심 장소
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              disabled={busy}
              onPress={() => router.push("/profile")}
              style={s.navItem}
            >
              <Ionicons
                name="person-outline"
                size={23}
                color={C.muted}
              />
              <Text style={s.navText}>내 정보</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* 삭제 확인: 웹·모바일 공통 */}
      <Modal
        visible={deleteOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDelete}
      >
        <View style={s.overlay}>
          <View style={s.modalCard}>
            <Text style={s.sectionTitle}>
              관심 장소를 삭제할까요?
            </Text>

            <Text style={s.description}>
              {selectedPlace
                ? getPlaceTitle(selectedPlace)
                : "선택한 장소"}
            </Text>

            <Text style={s.description}>
              삭제한 항목은 되돌릴 수 없어요.
            </Text>

            {!!deleteError && (
              <Text
                accessibilityRole="alert"
                style={s.error}
              >
                {deleteError}
              </Text>
            )}

            <Button
              title={busy ? "삭제 중..." : "삭제하기"}
              disabled={busy}
              onPress={() => void confirmDelete()}
            />

            <Button
              title="취소"
              secondary
              disabled={busy}
              onPress={closeDelete}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function PlaceForm({
  initial,
  editing,
  busy,
  onSubmit,
  onCancel,
}: {
  initial: PlaceDraft;
  editing: boolean;
  busy: boolean;
  onSubmit: (draft: PlaceDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<PlaceDraft>(() => ({
    sourceUrl: initial.sourceUrl,
    name: initial.name,
    region: initial.region,
    category: initial.category,
  }));

  const [error, setError] = useState("");
  const submitting = useRef(false);

  const categories = [
    ...new Set<string>([
      ...PLACE_CATEGORIES,
      initial.category,
    ]),
  ];

  function change(
    field: keyof PlaceDraft,
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      [field]: value,
    }));
    setError("");
  }

  async function submit(urlOnly = false) {
    if (submitting.current || busy) return;

    if (urlOnly && !draft.sourceUrl.trim()) {
      setError("먼저 원문 URL을 입력해 주세요.");
      return;
    }

    submitting.current = true;
    setError("");

    try {
      await onSubmit(
        urlOnly
          ? {
              ...emptyPlaceDraft(),
              sourceUrl: draft.sourceUrl,
            }
          : draft,
      );
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      submitting.current = false;
    }
  }

  return (
    <View>
      <Text style={s.fieldLabel}>원문 URL</Text>

      <TextInput
        accessibilityLabel="원문 URL"
        value={draft.sourceUrl}
        onChangeText={(value) =>
          change("sourceUrl", value)
        }
        editable={!busy}
        placeholder="https:// 또는 공유 링크 붙여넣기"
        placeholderTextColor={C.muted}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        style={s.input}
      />

      <Text style={s.hint}>
        URL만 저장하고 나머지 정보는 나중에 입력해도 돼요.
      </Text>

      <Text style={s.formTitle}>
        어떤 장소를 기억해 둘까요?
      </Text>

      <Text style={s.fieldLabel}>장소 이름</Text>

      <TextInput
        accessibilityLabel="장소 이름"
        value={draft.name}
        onChangeText={(value) =>
          change("name", value)
        }
        editable={!busy}
        placeholder="예: 서울숲 베이커리 카페"
        placeholderTextColor={C.muted}
        maxLength={80}
        style={s.input}
      />

      <Text style={s.fieldLabel}>
        지역 또는 장소 위치
      </Text>

      <TextInput
        accessibilityLabel="지역 또는 장소 위치"
        value={draft.region}
        onChangeText={(value) =>
          change("region", value)
        }
        editable={!busy}
        placeholder="예: 서울 성수동"
        placeholderTextColor={C.muted}
        maxLength={120}
        style={s.input}
      />

      <Text style={s.fieldLabel}>카테고리</Text>

      <View style={s.options}>
        {categories.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            disabled={busy}
            accessibilityState={{
              selected: draft.category === item,
              disabled: busy,
            }}
            onPress={() =>
              change("category", item)
            }
            style={[
              s.chip,
              draft.category === item &&
                s.selectedChip,
            ]}
          >
            <Text
              style={[
                s.chipText,
                draft.category === item &&
                  s.selectedChipText,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.fieldLabel}>
        개인 메모 · 준비 중
      </Text>

      <TextInput
        accessibilityLabel="개인 메모 준비 중"
        editable={false}
        value=""
        placeholder="메모 저장 기능은 준비 중이에요."
        placeholderTextColor={C.muted}
        multiline
        style={[s.input, s.memoDisabled]}
      />

      <Notice text="원문 URL, 장소 이름, 지역 중 하나 이상 입력하면 저장할 수 있어요. 카테고리를 선택하지 않으면 미분류로 저장돼요." />

      {!!error && (
        <Text
          accessibilityRole="alert"
          style={s.error}
        >
          {error}
        </Text>
      )}

      <Button
        title={
          busy
            ? "저장 중..."
            : editing
              ? "변경 내용 저장"
              : "저장하기"
        }
        disabled={busy}
        onPress={() => void submit()}
      />

      {!editing && (
        <Button
          title="URL만 먼저 저장하기"
          secondary
          disabled={busy || !draft.sourceUrl.trim()}
          onPress={() => void submit(true)}
        />
      )}

      <Button
        title="취소하고 돌아가기"
        secondary
        disabled={busy}
        onPress={onCancel}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  flex: {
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
    marginBottom: 22,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 21,
    lineHeight: 30,
    fontWeight: "700",
    color: C.primary,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 30,
    fontWeight: "700",
    color: C.text,
  },
  eyebrow: {
    fontSize: 12,
    lineHeight: 20,
    fontWeight: "700",
    color: C.primary,
  },
  description: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 21,
    color: C.muted,
  },
  hint: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 18,
    color: C.muted,
  },
  label: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: C.text,
  },
  error: {
    marginVertical: 12,
    fontSize: 13,
    lineHeight: 21,
    color: C.error,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.72,
  },
  button: {
    minHeight: 50,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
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
  secondaryButtonText: {
    color: C.primary,
  },
  card: {
    padding: 18,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.white,
  },
  cardTitle: {
    marginTop: 12,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
    color: C.text,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: C.mint,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "700",
    color: C.primary,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.white,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingVertical: 12,
    fontSize: 13,
    color: C.text,
  },
  clearButton: {
    minHeight: 44,
    width: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  filters: {
    gap: 7,
    paddingVertical: 14,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7FAF8",
  },
  chipText: {
    fontSize: 12,
    lineHeight: 18,
    color: C.muted,
  },
  selectedChip: {
    borderColor: "#8AB8A6",
    backgroundColor: C.mint,
  },
  selectedChipText: {
    color: C.primary,
    fontWeight: "700",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    gap: 6,
    marginTop: 6,
  },
  linkText: {
    fontSize: 12,
    lineHeight: 19,
    color: C.primary,
  },
  empty: {
    marginTop: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    backgroundColor: C.white,
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    color: C.text,
  },
  centerText: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    color: C.muted,
  },
  progress: {
    marginVertical: 10,
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginTop: 18,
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
  hero: {
    alignItems: "center",
    gap: 14,
    paddingTop: 20,
    paddingBottom: 22,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: "700",
    color: C.primary,
    textAlign: "center",
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primary,
  },
  largeIcon: {
    width: 76,
    height: 76,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.mint,
  },
  smallIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.mint,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
  },
  urlCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 14,
    backgroundColor: C.mint,
  },
  urlText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 20,
    color: C.primary,
  },
  deleteButton: {
    minHeight: 48,
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteText: {
    color: C.error,
    fontSize: 13,
    fontWeight: "600",
  },
  fieldLabel: {
    marginTop: 18,
    marginBottom: 9,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: C.text,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    fontSize: 14,
    color: C.text,
    backgroundColor: C.white,
  },
  formTitle: {
    marginTop: 26,
    fontSize: 20,
    lineHeight: 29,
    fontWeight: "600",
    color: C.text,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  memoDisabled: {
    minHeight: 90,
    backgroundColor: "#EBF0ED",
    textAlignVertical: "top",
  },
  bottomNav: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.white,
  },
  navContent: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    flexDirection: "row",
    paddingVertical: 8,
  },
  navItem: {
    flex: 1,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  navText: {
    fontSize: 10,
    lineHeight: 16,
    color: C.muted,
  },
  activeNavText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: C.primary,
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
});