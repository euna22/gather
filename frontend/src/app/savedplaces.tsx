import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import {
  useRef,
  useState,
  type ComponentProps,
} from "react";
import {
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
  createSavedPlace,
  deleteSavedPlace,
  emptyPlaceDraft,
  getPlaceTitle,
  normalizePlaceUrl,
  updateSavedPlace,
  useSavedPlaces,
  type PlaceCategory,
  type PlaceDraft,
  type SavedPlace,
} from "@/stores/saved-place-store";

type IconName = ComponentProps<typeof Ionicons>["name"];

type ScreenState =
  | { type: "list" }
  | { type: "create" }
  | { type: "detail"; id: string }
  | { type: "edit"; id: string }
  | { type: "saved"; id: string };

type CategoryFilter = "전체" | PlaceCategory;

const FILTERS: readonly CategoryFilter[] = [
  "전체",
  ...PLACE_CATEGORIES,
];

const CATEGORY_ICONS: Record<PlaceCategory, IconName> = {
  음식점: "restaurant-outline",
  카페: "cafe-outline",
  놀거리: "ticket-outline",
  쇼핑: "bag-outline",
  기타: "location-outline",
  미분류: "bookmark-outline",
};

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

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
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
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && styles.secondaryButtonText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function CategoryBadge({ category }: { category: PlaceCategory }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{category}</Text>
    </View>
  );
}

function InfoNotice({ text }: { text: string }) {
  return (
    <View style={styles.notice}>
      <Ionicons
        name="information-circle-outline"
        size={21}
        color={COLORS.primary}
      />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

function PlacePreview({ place }: { place: SavedPlace }) {
  return (
    <View style={styles.previewCard}>
      <View style={styles.previewIcon}>
        <Ionicons
          name={CATEGORY_ICONS[place.category]}
          size={28}
          color={COLORS.primary}
        />
      </View>

      <View style={styles.flex}>
        <CategoryBadge category={place.category} />

        <Text style={styles.cardTitle}>
          {getPlaceTitle(place)}
        </Text>

        <Text style={styles.description}>
          {place.region || "지역 미입력"}
        </Text>
      </View>
    </View>
  );
}

function DetailRow({
  icon,
  title,
  value,
  divider = false,
}: {
  icon: IconName;
  title: string;
  value: string;
  divider?: boolean;
}) {
  return (
    <View style={[styles.detailRow, divider && styles.divider]}>
      <View style={styles.smallIconBox}>
        <Ionicons
          name={icon}
          size={22}
          color={COLORS.primary}
        />
      </View>

      <View style={styles.flex}>
        <Text style={styles.smallTitle}>{title}</Text>
        <Text style={styles.description}>{value}</Text>
      </View>
    </View>
  );
}

export default function SavedPlacesScreen() {
  const router = useRouter();
  const places = useSavedPlaces();

  const [screen, setScreen] = useState<ScreenState>({
    type: "list",
  });

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("전체");
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const selectedPlace =
    "id" in screen
      ? places.find((place) => place.id === screen.id)
      : undefined;

  const deleteTarget = places.find((place) => place.id === deleteId);

  const normalizedQuery = query.trim().toLocaleLowerCase();

  const filteredPlaces = places.filter((place) => {
    const categoryMatches =
      category === "전체" || place.category === category;

    const searchable = [
      getPlaceTitle(place),
      place.name,
      place.region,
      place.category,
      place.memo,
      place.sourceUrl,
    ]
      .join(" ")
      .toLocaleLowerCase();

    return categoryMatches && searchable.includes(normalizedQuery);
  });

  const titles: Record<ScreenState["type"], string> = {
    list: "내 관심 장소",
    create: "관심 장소 저장",
    detail: "관심 장소 상세",
    edit: "관심 장소 수정",
    saved: "저장 완료",
  };

  function changeScreen(next: ScreenState) {
    setError("");
    setScreen(next);
  }

  function showList(clearFilters = false) {
    if (clearFilters) {
      setQuery("");
      setCategory("전체");
    }

    changeScreen({ type: "list" });
  }

  function goBack() {
    if (screen.type === "list") {
      router.replace("/home");
      return;
    }

    if (screen.type === "edit") {
      changeScreen({ type: "detail", id: screen.id });
      return;
    }

    showList();
  }

  async function openSource(place: SavedPlace) {
    setError("");

    try {
      const url = normalizePlaceUrl(place.sourceUrl);

      if (!url) {
        throw new Error("등록된 원문 URL이 없어요.");
      }

      await Linking.openURL(url);
    } catch (caught: unknown) {
      setError(messageOf(caught, "원문 링크를 열지 못했어요."));
    }
  }

  function requestDelete(id: string) {
    setDeleteError("");
    setDeleteId(id);
  }

  function closeDelete() {
    setDeleteId(null);
    setDeleteError("");
  }

  function confirmDelete() {
    if (!deleteId) return;

    try {
      deleteSavedPlace(deleteId);
      closeDelete();
      showList();
    } catch (caught: unknown) {
      setDeleteError(
        messageOf(caught, "관심 장소를 삭제하지 못했어요."),
      );
    }
  }

  const missingPlace =
    screen.type !== "list" &&
    screen.type !== "create" &&
    !selectedPlace;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 공통 헤더 */}
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              onPress={goBack}
              style={styles.iconButton}
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color={COLORS.primary}
              />
            </Pressable>

            <Text style={styles.headerTitle}>
              {titles[screen.type]}
            </Text>

            {screen.type === "list" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="관심 장소 추가"
                onPress={() => changeScreen({ type: "create" })}
                style={styles.iconButton}
              >
                <Ionicons
                  name="add"
                  size={27}
                  color={COLORS.primary}
                />
              </Pressable>
            ) : (
              <View style={styles.iconButton} />
            )}
          </View>

          <View style={styles.testNotice}>
            <Text style={styles.testNoticeText}>
              화면 테스트 · 실제 계정별 저장은 아직 연결되지 않았어요.
              새로고침하면 저장한 항목이 초기화돼요.
            </Text>
          </View>

          {!!error && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          )}

          {/* 목록 화면 */}
          {screen.type === "list" && (
            <>
              <View style={styles.listHeading}>
                <View style={styles.flex}>
                  <Text style={styles.eyebrow}>
                    나만의 관심 장소 보관함
                  </Text>

                  <Text style={styles.sectionTitle}>
                    전체 {places.length}개
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => changeScreen({ type: "create" })}
                  style={styles.addButton}
                >
                  <Ionicons
                    name="add"
                    size={18}
                    color={COLORS.primary}
                  />
                  <Text style={styles.addButtonText}>새로 추가</Text>
                </Pressable>
              </View>

              <View style={styles.searchBox}>
                <Ionicons
                  name="search-outline"
                  size={20}
                  color={COLORS.secondaryText}
                />

                <TextInput
                  accessibilityLabel="관심 장소 검색"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="장소명, 지역, 카테고리, 메모 검색"
                  placeholderTextColor={COLORS.secondaryText}
                  style={styles.searchInput}
                  returnKeyType="search"
                />

                {!!query && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="검색어 지우기"
                    onPress={() => setQuery("")}
                    style={styles.clearButton}
                  >
                    <Ionicons
                      name="close-circle"
                      size={19}
                      color={COLORS.secondaryText}
                    />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {FILTERS.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === item }}
                    onPress={() => setCategory(item)}
                    style={[
                      styles.categoryChip,
                      category === item && styles.selectedChip,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        category === item && styles.selectedCategoryText,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {(query.trim() || category !== "전체") && (
                <Text style={styles.resultCount}>
                  검색 결과 {filteredPlaces.length}개
                </Text>
              )}

              {filteredPlaces.length === 0 ? (
                <View style={styles.emptyCard}>
                  <View style={styles.largeIconBox}>
                    <Ionicons
                      name={
                        places.length === 0
                          ? "bookmark-outline"
                          : "search-outline"
                      }
                      size={30}
                      color={COLORS.primary}
                    />
                  </View>

                  <Text style={styles.emptyTitle}>
                    {places.length === 0
                      ? "아직 저장한 관심 장소가 없어요."
                      : "검색 결과가 없어요."}
                  </Text>

                  <Text style={styles.centerDescription}>
                    {places.length === 0
                      ? "가고 싶은 장소나 기억해 둘 링크를\n첫 관심 장소로 등록해 보세요."
                      : "다른 검색어나 카테고리로 확인해 보세요."}
                  </Text>

                  <Button
                    title={
                      places.length === 0
                        ? "첫 관심 장소 추가하기"
                        : "검색 조건 초기화"
                    }
                    onPress={() => {
                      if (places.length === 0) {
                        changeScreen({ type: "create" });
                      } else {
                        setQuery("");
                        setCategory("전체");
                      }
                    }}
                  />
                </View>
              ) : (
                filteredPlaces.map((place) => (
                  <View key={place.id} style={styles.placeCard}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${getPlaceTitle(place)} 상세 보기`}
                      onPress={() =>
                        changeScreen({ type: "detail", id: place.id })
                      }
                    >
                      <View style={styles.between}>
                        <CategoryBadge category={place.category} />

                        <View style={styles.inline}>
                          <Text style={styles.smallHint}>상세 보기</Text>
                          <Ionicons
                            name="chevron-forward"
                            size={14}
                            color={COLORS.secondaryText}
                          />
                        </View>
                      </View>

                      <Text style={styles.cardTitle}>
                        {getPlaceTitle(place)}
                      </Text>

                      <View style={styles.locationRow}>
                        <Ionicons
                          name="location-outline"
                          size={16}
                          color={COLORS.secondaryText}
                        />
                        <Text style={styles.locationText}>
                          {place.region || "지역 미입력"}
                        </Text>
                      </View>

                      {!!place.memo && (
                        <View style={styles.memoBox}>
                          <Text
                            numberOfLines={2}
                            style={styles.memoText}
                          >
                            {place.memo}
                          </Text>
                        </View>
                      )}
                    </Pressable>

                    {!!place.sourceUrl && (
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel="원문 링크 열기"
                        onPress={() => void openSource(place)}
                        style={styles.sourceLink}
                      >
                        <Ionicons
                          name="link-outline"
                          size={17}
                          color={COLORS.primary}
                        />
                        <Text style={styles.sourceLinkText}>
                          원문 링크 열기
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))
              )}
            </>
          )}

          {/* 새 장소 추가 */}
          {screen.type === "create" && (
            <PlaceForm
              key="create"
              initial={emptyPlaceDraft()}
              editing={false}
              onCancel={() => showList()}
              onSubmit={(draft) => {
                const place = createSavedPlace(draft);
                changeScreen({ type: "saved", id: place.id });
              }}
            />
          )}

          {/* 저장 완료 */}
          {screen.type === "saved" && selectedPlace && (
            <>
              <View style={styles.successSection}>
                <View style={styles.successIcon}>
                  <Ionicons
                    name="checkmark"
                    size={36}
                    color={COLORS.white}
                  />
                </View>

                <Text style={styles.successTitle}>
                  관심 장소로 저장했어요
                </Text>

                <Text style={styles.centerDescription}>
                  모임을 만들지 않아도 검색하고 관리할 수 있어요.
                </Text>
              </View>

              <PlacePreview place={selectedPlace} />

              <InfoNotice text="게시물이나 위치를 자동 분석하지 않아요. 입력한 정보와 원문 URL만 저장해요." />

              <Button
                title="내 관심 장소 보기"
                onPress={() => showList(true)}
              />

              <Button
                title="정보 다시 입력하기"
                secondary
                onPress={() =>
                  changeScreen({ type: "edit", id: selectedPlace.id })
                }
              />
            </>
          )}

          {/* 상세 화면 */}
          {screen.type === "detail" && selectedPlace && (
            <>
              <View style={styles.detailHero}>
                <View style={styles.largeIconBox}>
                  <Ionicons
                    name={CATEGORY_ICONS[selectedPlace.category]}
                    size={32}
                    color={COLORS.primary}
                  />
                </View>

                <CategoryBadge category={selectedPlace.category} />

                <Text style={styles.detailTitle}>
                  {getPlaceTitle(selectedPlace)}
                </Text>
              </View>

              <View style={styles.detailInfoCard}>
                <DetailRow
                  icon="map-outline"
                  title="지역 및 위치"
                  value={selectedPlace.region || "아직 입력하지 않았어요."}
                  divider
                />

                <DetailRow
                  icon="storefront-outline"
                  title="카테고리"
                  value={selectedPlace.category}
                  divider
                />

                <DetailRow
                  icon="chatbubble-outline"
                  title="개인 메모"
                  value={selectedPlace.memo || "아직 작성한 메모가 없어요."}
                />
              </View>

              {!!selectedPlace.sourceUrl && (
                <View style={styles.urlCard}>
                  <Text style={styles.smallTitle}>원문 URL</Text>
                  <Text selectable style={styles.urlText}>
                    {selectedPlace.sourceUrl}
                  </Text>
                </View>
              )}

              <Button
                title={
                  selectedPlace.sourceUrl
                    ? "원문 링크 열기"
                    : "등록된 원문 링크가 없어요"
                }
                disabled={!selectedPlace.sourceUrl}
                secondary
                onPress={() => void openSource(selectedPlace)}
              />

              <Button
                title="장소 정보 수정"
                onPress={() =>
                  changeScreen({ type: "edit", id: selectedPlace.id })
                }
              />

              <Pressable
                accessibilityRole="button"
                onPress={() => requestDelete(selectedPlace.id)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText}>저장 항목 삭제</Text>
              </Pressable>
            </>
          )}

          {/* 수정 화면 */}
          {screen.type === "edit" && selectedPlace && (
            <PlaceForm
              key={`edit-${selectedPlace.id}`}
              initial={{
                sourceUrl: selectedPlace.sourceUrl,
                name: selectedPlace.name,
                region: selectedPlace.region,
                category: selectedPlace.category,
                memo: selectedPlace.memo,
              }}
              editing
              onCancel={() =>
                changeScreen({ type: "detail", id: selectedPlace.id })
              }
              onSubmit={(draft) => {
                const updated = updateSavedPlace(selectedPlace.id, draft);
                changeScreen({ type: "detail", id: updated.id });
              }}
            />
          )}

          {missingPlace && (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                관심 장소를 찾을 수 없어요.
              </Text>
              <Text style={styles.centerDescription}>
                테스트 데이터는 새로고침하면 초기화돼요.
              </Text>
              <Button
                title="목록으로 돌아가기"
                onPress={() => showList()}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 목록 화면의 하단 메뉴 */}
      {screen.type === "list" && (
        <View style={styles.bottomNav}>
          <View style={styles.bottomNavContent}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              onPress={() => router.replace("/home")}
              style={styles.navItem}
            >
              <Ionicons
                name="home-outline"
                size={22}
                color={COLORS.secondaryText}
              />
              <Text style={styles.navText}>홈</Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
              onPress={() => showList()}
              style={styles.navItem}
            >
              <Ionicons
                name="storefront"
                size={22}
                color={COLORS.primary}
              />
              <Text style={styles.activeNavText}>관심 장소</Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              onPress={() => router.push("/profile")}
              style={styles.navItem}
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
      )}

      {/* 웹과 모바일에서 공통으로 사용하는 삭제 확인 */}
      <Modal
        visible={deleteId !== null}
        transparent
        animationType="fade"
        onRequestClose={closeDelete}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>
              관심 장소를 삭제할까요?
            </Text>

            <Text style={styles.description}>
              {deleteTarget ? getPlaceTitle(deleteTarget) : "선택한 항목"}
            </Text>

            <Text style={styles.description}>
              삭제한 항목은 되돌릴 수 없어요.
            </Text>

            {!!deleteError && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {deleteError}
              </Text>
            )}

            <Button title="삭제하기" onPress={confirmDelete} />
            <Button title="취소" secondary onPress={closeDelete} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function PlaceForm({
  initial,
  editing,
  onSubmit,
  onCancel,
}: {
  initial: PlaceDraft;
  editing: boolean;
  onSubmit: (draft: PlaceDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<PlaceDraft>(() => ({ ...initial }));
  const [error, setError] = useState("");
  const submitting = useRef(false);

  function changeField<K extends keyof PlaceDraft>(
    field: K,
    value: PlaceDraft[K],
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError("");
  }

  function submit(urlOnly = false) {
    if (submitting.current) return;

    if (urlOnly && !draft.sourceUrl.trim()) {
      setError("먼저 원문 URL을 입력해 주세요.");
      return;
    }

    submitting.current = true;
    setError("");

    try {
      const payload = urlOnly
        ? {
            ...emptyPlaceDraft(),
            sourceUrl: draft.sourceUrl,
          }
        : draft;

      onSubmit(payload);
    } catch (caught: unknown) {
      submitting.current = false;
      setError(messageOf(caught, "관심 장소를 저장하지 못했어요."));
    }
  }

  return (
    <View>
      <Text style={styles.fieldLabel}>원문 URL</Text>

      <View style={styles.urlInputRow}>
        <Ionicons
          name="link-outline"
          size={21}
          color={COLORS.primary}
        />

        <TextInput
          accessibilityLabel="원문 URL"
          value={draft.sourceUrl}
          onChangeText={(value) => changeField("sourceUrl", value)}
          placeholder="https:// 또는 원문 링크 붙여넣기"
          placeholderTextColor={COLORS.secondaryText}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={2048}
          style={styles.urlInput}
        />
      </View>

      <Text style={styles.fieldHint}>
        URL만 저장해 두고 장소 정보는 나중에 입력해도 돼요.
      </Text>

      <Text style={styles.formEyebrow}>알고 있는 정보 입력</Text>
      <Text style={styles.formTitle}>
        어떤 장소를 기억해 둘까요?
      </Text>

      <Text style={styles.fieldLabel}>장소 이름</Text>
      <TextInput
        accessibilityLabel="장소 이름"
        value={draft.name}
        onChangeText={(value) => changeField("name", value)}
        placeholder="예: 서울숲 베이커리 카페"
        placeholderTextColor={COLORS.secondaryText}
        maxLength={80}
        style={styles.input}
      />

      <Text style={styles.fieldLabel}>지역 또는 장소 위치</Text>
      <TextInput
        accessibilityLabel="지역 또는 장소 위치"
        value={draft.region}
        onChangeText={(value) => changeField("region", value)}
        placeholder="예: 서울 성수동"
        placeholderTextColor={COLORS.secondaryText}
        maxLength={120}
        style={styles.input}
      />

      <Text style={styles.fieldLabel}>카테고리</Text>
      <View style={styles.categoryOptions}>
        {PLACE_CATEGORIES.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: draft.category === item }}
            onPress={() => changeField("category", item)}
            style={[
              styles.categoryChip,
              draft.category === item && styles.selectedChip,
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                draft.category === item && styles.selectedCategoryText,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>개인 메모</Text>
      <TextInput
        accessibilityLabel="개인 메모"
        value={draft.memo}
        onChangeText={(value) => changeField("memo", value)}
        placeholder="예: 햇살 좋은 날 친구와 가보기"
        placeholderTextColor={COLORS.secondaryText}
        maxLength={500}
        multiline
        textAlignVertical="top"
        style={[styles.input, styles.memoInput]}
      />

      <Text style={styles.memoCount}>{draft.memo.length}/500</Text>

      <InfoNotice text="장소 이름 또는 원문 URL 중 하나만 입력해도 저장할 수 있어요. 카테고리의 기본값은 미분류예요. 장소 검색이나 게시물 자동 분석은 아직 연결되지 않았어요." />

      {!!error && (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {error}
        </Text>
      )}

      <Button
        title={editing ? "변경 내용 저장" : "저장하기"}
        onPress={() => submit()}
      />

      {!editing && (
        <Button
          title="URL만 먼저 저장하기"
          secondary
          disabled={!draft.sourceUrl.trim()}
          onPress={() => submit(true)}
        />
      )}

      <Pressable
        accessibilityRole="button"
        onPress={onCancel}
        style={styles.cancelButton}
      >
        <Text style={styles.cancelText}>취소하고 돌아가기</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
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
    marginBottom: 16,
    gap: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 21,
    lineHeight: 30,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.primary,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.4 },

  testNotice: {
    padding: 12,
    marginBottom: 20,
    borderRadius: 12,
    backgroundColor: "#FFF5DC",
  },
  testNoticeText: {
    fontSize: 11,
    lineHeight: 18,
    color: "#746038",
  },
  errorText: {
    marginVertical: 10,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.error,
  },
  smallTitle: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: COLORS.text,
  },
  description: {
    marginTop: 5,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },
  centerDescription: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
    color: COLORS.secondaryText,
  },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 30,
    fontWeight: "700",
    color: COLORS.text,
  },
  eyebrow: {
    marginBottom: 4,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  inline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  listHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    gap: 5,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  addButtonText: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "700",
    color: COLORS.primary,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    fontSize: 13,
    color: COLORS.text,
  },
  clearButton: {
    width: 30,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  filterRow: {
    gap: 7,
    paddingTop: 14,
    paddingBottom: 16,
  },
  categoryChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7FAF8",
  },
  selectedChip: {
    borderColor: "#8AB8A6",
    backgroundColor: COLORS.mint,
  },
  categoryText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  selectedCategoryText: {
    fontWeight: "700",
    color: COLORS.primary,
  },
  resultCount: {
    marginBottom: 12,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },

  placeCard: {
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "700",
    color: COLORS.primary,
  },
  smallHint: {
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.secondaryText,
  },
  cardTitle: {
    marginTop: 10,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    color: COLORS.text,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  locationText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  memoBox: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#F5F8F6",
  },
  memoText: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondaryText,
  },
  sourceLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 40,
    marginTop: 5,
  },
  sourceLinkText: {
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.primary,
  },

  emptyCard: {
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  largeIconBox: {
    width: 72,
    height: 72,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 23,
    backgroundColor: COLORS.mint,
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.text,
  },

  fieldLabel: {
    marginTop: 18,
    marginBottom: 9,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: COLORS.text,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  urlInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
  },
  urlInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingVertical: 12,
    fontSize: 12,
    color: COLORS.text,
  },
  fieldHint: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  formEyebrow: {
    marginTop: 26,
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "700",
    color: COLORS.primary,
  },
  formTitle: {
    marginTop: 5,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600",
    color: COLORS.text,
  },
  categoryOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  memoInput: { minHeight: 100 },
  memoCount: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "right",
    color: COLORS.secondaryText,
  },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginTop: 18,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: "#F5F8F6",
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.secondaryText,
  },
  button: {
    minHeight: 50,
    marginTop: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: COLORS.primary,
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.white,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  secondaryButtonText: { color: COLORS.primary },
  cancelButton: {
    minHeight: 44,
    padding: 12,
    marginTop: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.secondaryText,
  },

  successSection: {
    alignItems: "center",
    paddingTop: 22,
    paddingBottom: 24,
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  successTitle: {
    marginTop: 20,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.primary,
  },
  previewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  previewIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.mint,
  },

  detailHero: {
    alignItems: "center",
    gap: 14,
    paddingTop: 20,
    paddingBottom: 26,
  },
  detailTitle: {
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
    color: COLORS.text,
  },
  detailInfoCard: {
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 18,
  },
  smallIconBox: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.mint,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  urlCard: {
    padding: 14,
    marginTop: 14,
    borderRadius: 14,
    backgroundColor: COLORS.mint,
  },
  urlText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.primary,
  },
  deleteButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  deleteText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
    color: COLORS.error,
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
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  navText: {
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.secondaryText,
  },
  activeNavText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },
  modalOverlay: {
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
    backgroundColor: COLORS.white,
  },
});