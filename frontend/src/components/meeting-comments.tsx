import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  createMeetingCommentApi,
  deleteMeetingCommentApi,
  getMeetingCommentsApi,
  updateMeetingCommentApi,
  type MeetingComment,
} from "@/api/meeting-comments";

type Props = {
  meetingId: string;
  meetingPlaceId: string;
  currentUserId: string;
  disabled?: boolean;
  onBusyChange: (busy: boolean) => void;
};

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "댓글 요청을 처리하지 못했어요.";
}

function displayTime(value: string | null): string {
  if (!value) return "";

  // 백엔드 LocalDateTime 값을 임의로 다른 시간대로 변환하지 않습니다.
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/,
  );

  if (!match) return "";

  return `${match[1]}.${match[2]}.${match[3]} ${match[4]}:${match[5]}`;
}

function ActionButton({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        disabled && s.disabled,
        pressed && !disabled && s.pressed,
      ]}
    >
      <Text style={[s.buttonText, secondary && s.secondaryText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function MeetingComments({
  meetingId,
  meetingPlaceId,
  currentUserId,
  disabled = false,
  onBusyChange,
}: Props) {
  const [comments, setComments] = useState<MeetingComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MeetingComment | null>(null);
  const [busy, setBusy] = useState(false);

  const alive = useRef(false);
  const busyRef = useRef(false);
  const busyCallback = useRef(onBusyChange);

  busyCallback.current = onBusyChange;

  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
      busyCallback.current(false);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setLoadError("");

    async function load() {
      try {
        const data = await getMeetingCommentsApi(
          meetingId,
          meetingPlaceId,
          controller.signal,
        );

        if (alive.current && !controller.signal.aborted) {
          setComments(data);
        }
      } catch (error) {
        if (alive.current && !controller.signal.aborted) {
          setLoadError(errorMessage(error));
        }
      } finally {
        if (alive.current && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [meetingId, meetingPlaceId, reloadKey]);

  const locked = disabled || busy || loading;
  const canWrite = !locked && !loadError;

  function clearMessages() {
    setActionError("");
    setSuccess("");
  }

  function reload() {
    if (disabled || busyRef.current || loading) return;

    clearMessages();
    setReloadKey((value) => value + 1);
  }

  async function run(work: () => Promise<void>) {
    if (disabled || busyRef.current || loading || loadError) return;

    busyRef.current = true;
    setBusy(true);
    busyCallback.current(true);
    clearMessages();

    try {
      await work();
    } catch (error) {
      if (alive.current) {
        setActionError(errorMessage(error));
      }
    } finally {
      busyRef.current = false;

      if (alive.current) {
        setBusy(false);
        busyCallback.current(false);
      }
    }
  }

  function createComment() {
    void run(async () => {
      const saved = await createMeetingCommentApi(
        meetingId,
        meetingPlaceId,
        content,
      );

      if (!alive.current) return;

      setComments((current) => [
        saved,
        ...current.filter((item) => item.commentId !== saved.commentId),
      ]);
      setContent("");
      setSuccess("댓글을 등록했어요.");
    });
  }

  function startEdit(comment: MeetingComment) {
    if (!canWrite || comment.userId !== currentUserId) return;

    clearMessages();
    setEditingId(comment.commentId);
    setEditingContent(comment.comment);
  }

  function cancelEdit() {
    if (locked) return;

    setEditingId(null);
    setEditingContent("");
    clearMessages();
  }

  function saveEdit() {
    const target = comments.find((item) => item.commentId === editingId);

    if (!target || target.userId !== currentUserId) return;

    void run(async () => {
      const saved = await updateMeetingCommentApi(
        meetingId,
        meetingPlaceId,
        target.commentId,
        editingContent,
      );

      if (!alive.current) return;

      setComments((current) =>
        current.map((item) =>
          item.commentId === saved.commentId ? saved : item,
        ),
      );
      setEditingId(null);
      setEditingContent("");
      setSuccess("댓글을 수정했어요.");
    });
  }

  function askDelete(comment: MeetingComment) {
    if (!canWrite || comment.userId !== currentUserId) return;

    clearMessages();
    setDeleteTarget(comment);
  }

  function closeDelete() {
    if (busyRef.current) return;

    setDeleteTarget(null);
    setActionError("");
  }

  function confirmDelete() {
    if (!deleteTarget || deleteTarget.userId !== currentUserId) return;

    const commentId = deleteTarget.commentId;

    void run(async () => {
      await deleteMeetingCommentApi(
        meetingId,
        meetingPlaceId,
        commentId,
      );

      if (!alive.current) return;

      setComments((current) =>
        current.filter((item) => item.commentId !== commentId),
      );

      if (editingId === commentId) {
        setEditingId(null);
        setEditingContent("");
      }

      setDeleteTarget(null);
      setSuccess("댓글을 삭제했어요.");
    });
  }

  return (
    <View style={s.section}>
      <View style={s.headingRow}>
        <Text style={s.heading}>
          댓글{!loading && !loadError ? ` ${comments.length}` : ""}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="댓글 새로고침"
          accessibilityState={{ disabled: locked }}
          disabled={locked}
          onPress={reload}
          style={[s.refresh, locked && s.disabled]}
        >
          <Ionicons name="refresh-outline" size={22} color="#124E46" />
        </Pressable>
      </View>

      <Text style={s.description}>
        이 장소에 대한 의견을 나눠보세요.
      </Text>

      {!!success && <Text style={s.success}>{success}</Text>}

      {!!actionError && !deleteTarget && (
        <Text accessibilityRole="alert" style={s.error}>
          {actionError}
        </Text>
      )}

      {loading ? (
        <View style={s.status}>
          <ActivityIndicator color="#124E46" />
          <Text style={s.description}>댓글을 불러오는 중이에요.</Text>
        </View>
      ) : loadError ? (
        <View style={s.card}>
          <Text accessibilityRole="alert" style={s.error}>
            {loadError}
          </Text>
          <ActionButton
            title="댓글 다시 불러오기"
            onPress={reload}
            disabled={disabled || busy}
          />
        </View>
      ) : (
        <>
          <View style={s.card}>
            <Text style={s.label}>댓글 작성</Text>

            <TextInput
              value={content}
              onChangeText={setContent}
              editable={canWrite && editingId === null}
              accessibilityLabel="새 댓글 내용"
              placeholder="이 장소에 대한 의견을 입력해 주세요."
              placeholderTextColor="#68756F"
              multiline
              maxLength={1000}
              textAlignVertical="top"
              style={s.input}
            />

            <Text style={s.count}>{content.length} / 1,000</Text>

            <ActionButton
              title={busy && editingId === null && !deleteTarget
                ? "등록 중..."
                : "댓글 등록"}
              disabled={!canWrite || editingId !== null || !content.trim()}
              onPress={createComment}
            />
          </View>

          {comments.length === 0 ? (
            <View style={s.status}>
              <Text style={s.description}>
                아직 댓글이 없어요. 첫 의견을 남겨보세요.
              </Text>
            </View>
          ) : (
            comments.map((item) => {
              const mine = item.userId === currentUserId;
              const editing = editingId === item.commentId;
              const time = displayTime(item.updatedAt);

              return (
                <View key={item.commentId} style={s.card}>
                  <View style={s.authorRow}>
                    <Ionicons
                      name="person-circle-outline"
                      size={27}
                      color="#124E46"
                    />

                    <Text style={s.author}>
                      {item.userName?.trim() || "이름 미등록"}
                    </Text>

                    {mine && <Text style={s.mine}>내 댓글</Text>}
                  </View>

                  {!!time && (
                    <Text style={s.time}>최근 저장 {time}</Text>
                  )}

                  {editing ? (
                    <>
                      <TextInput
                        value={editingContent}
                        onChangeText={setEditingContent}
                        editable={!locked}
                        accessibilityLabel="수정할 댓글 내용"
                        multiline
                        maxLength={1000}
                        textAlignVertical="top"
                        style={s.input}
                      />

                      <Text style={s.count}>
                        {editingContent.length} / 1,000
                      </Text>

                      <ActionButton
                        title={busy ? "저장 중..." : "수정 내용 저장"}
                        disabled={!canWrite || !editingContent.trim()}
                        onPress={saveEdit}
                      />
                      <ActionButton
                        title="수정 취소"
                        secondary
                        disabled={locked}
                        onPress={cancelEdit}
                      />
                    </>
                  ) : (
                    <>
                      <Text selectable style={s.body}>{item.comment}</Text>

                      {mine && (
                        <View style={s.actions}>
                          <Pressable
                            accessibilityRole="button"
                            disabled={!canWrite || editingId !== null}
                            onPress={() => startEdit(item)}
                            style={s.textButton}
                          >
                            <Text style={[
                              s.editText,
                              (!canWrite || editingId !== null) && s.disabled,
                            ]}>
                              수정
                            </Text>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            disabled={!canWrite || editingId !== null}
                            onPress={() => askDelete(item)}
                            style={s.textButton}
                          >
                            <Text style={[
                              s.deleteText,
                              (!canWrite || editingId !== null) && s.disabled,
                            ]}>
                              삭제
                            </Text>
                          </Pressable>
                        </View>
                      )}
                    </>
                  )}
                </View>
              );
            })
          )}
        </>
      )}

      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={closeDelete}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.heading}>댓글을 삭제할까요?</Text>
            <Text style={s.description}>
              삭제한 댓글은 복구할 수 없어요.
            </Text>

            <Text numberOfLines={4} style={s.preview}>
              {deleteTarget?.comment}
            </Text>

            {!!actionError && (
              <Text accessibilityRole="alert" style={s.error}>
                {actionError}
              </Text>
            )}

            <ActionButton
              title={busy ? "삭제 중..." : "삭제하기"}
              disabled={busy || disabled}
              onPress={confirmDelete}
            />
            <ActionButton
              title="취소"
              secondary
              disabled={busy}
              onPress={closeDelete}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  section: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#D5E8E0",
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: {
    fontSize: 19,
    lineHeight: 28,
    fontWeight: "700",
    color: "#124E46",
  },
  refresh: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  description: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 21,
    color: "#68756F",
  },
  card: {
    marginTop: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#D5E8E0",
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
  },
  status: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  label: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    color: "#19221E",
  },
  input: {
    minHeight: 110,
    marginTop: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#D5E8E0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    fontSize: 14,
    lineHeight: 22,
    color: "#19221E",
  },
  count: {
    marginTop: 6,
    textAlign: "right",
    fontSize: 11,
    color: "#68756F",
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  author: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    color: "#19221E",
  },
  mine: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#DDF5ED",
    fontSize: 11,
    color: "#124E46",
  },
  time: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 18,
    color: "#68756F",
  },
  body: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 23,
    color: "#19221E",
  },
  actions: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 6,
  },
  textButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  editText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#124E46",
  },
  deleteText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#A43737",
  },
  button: {
    minHeight: 46,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#124E46",
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  secondary: {
    borderWidth: 1,
    borderColor: "#D5E8E0",
    backgroundColor: "#FFFFFF",
  },
  secondaryText: { color: "#124E46" },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  error: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 21,
    color: "#A43737",
  },
  success: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 21,
    color: "#124E46",
  },
  overlay: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modal: {
    width: "100%",
    maxWidth: 400,
    padding: 22,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
  },
  preview: {
    marginVertical: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F0FAF6",
    fontSize: 14,
    lineHeight: 22,
    color: "#19221E",
  },
});