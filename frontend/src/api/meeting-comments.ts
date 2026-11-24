const BACKEND_URL = "http://localhost:8080";

export type MeetingComment = {
  commentId: string;
  userId: string;
  comment: string;
  userName: string | null;
  updatedAt: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseId(value: unknown): string {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return String(value);
  }

  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) {
    return value;
  }

  throw new Error("댓글, 작성자 또는 모임 ID를 확인해 주세요.");
}

function parseComment(value: unknown): MeetingComment {
  if (
    !isRecord(value) ||
    typeof value.comment !== "string" ||
    !(typeof value.userName === "string" || value.userName === null) ||
    !(typeof value.updatedAt === "string" || value.updatedAt === null)
  ) {
    throw new Error("댓글 응답 형식을 확인해 주세요.");
  }

  return {
    commentId: parseId(value.commentId),
    userId: parseId(value.userId),
    comment: value.comment,
    userName: value.userName,
    updatedAt: value.updatedAt,
  };
}

function validateContent(value: string): string {
  const comment = value.trim();

  if (!comment) {
    throw new Error("댓글 내용을 입력해 주세요.");
  }

  if (comment.length > 1000) {
    throw new Error("댓글은 1,000자 이내로 작성해 주세요.");
  }

  return comment;
}

async function request(
  meetingId: string,
  meetingPlaceId: string,
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: { comment: string },
  signal?: AbortSignal,
): Promise<unknown> {
  const url =
    `${BACKEND_URL}/api/meetings/${parseId(meetingId)}` +
    `/places/${parseId(meetingPlaceId)}/comments${path}`;

  let response: Response;

  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;

    throw new Error(
      method === "GET"
        ? "댓글을 불러오지 못했어요. 서버 연결을 확인해 주세요."
        : "서버 응답을 받지 못했어요. 처리됐을 수 있으니 댓글을 새로고침한 뒤 확인해 주세요.",
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
    }

    if (response.status === 403) {
      throw new Error("모임 참여 여부 또는 댓글 수정·삭제 권한을 확인해 주세요.");
    }

    if (response.status === 404) {
      throw new Error("장소 또는 댓글을 찾을 수 없어요.");
    }

    const raw = await response.text().catch(() => "");
    let message = "";

    try {
      const value: unknown = JSON.parse(raw);

      if (isRecord(value) && typeof value.message === "string") {
        message = value.message.trim();
      }
    } catch {
      if (!raw.includes("<")) {
        message = raw.trim();
      }
    }

    throw new Error(
      message && message.length <= 250
        ? message
        : `댓글 요청에 실패했어요. (${response.status})`,
    );
  }

  if (method === "DELETE") return null;

  try {
    return await response.json();
  } catch {
    throw new Error(
      method === "GET"
        ? "댓글 응답을 읽지 못했어요."
        : "처리 응답을 읽지 못했어요. 댓글을 새로고침해 결과를 확인해 주세요.",
    );
  }
}

export async function getMeetingCommentsApi(
  meetingId: string,
  meetingPlaceId: string,
  signal?: AbortSignal,
): Promise<MeetingComment[]> {
  const data = await request(
    meetingId,
    meetingPlaceId,
    "",
    "GET",
    undefined,
    signal,
  );

  if (!Array.isArray(data)) {
    throw new Error("댓글 목록 응답 형식을 확인해 주세요.");
  }

  const comments = data.map(parseComment);

  if (new Set(comments.map((item) => item.commentId)).size !== comments.length) {
    throw new Error("댓글 목록에 중복된 ID가 있어요.");
  }

  return comments;
}

export async function createMeetingCommentApi(
  meetingId: string,
  meetingPlaceId: string,
  content: string,
): Promise<MeetingComment> {
  const data = await request(
    meetingId,
    meetingPlaceId,
    "",
    "POST",
    { comment: validateContent(content) },
  );

  try {
    return parseComment(data);
  } catch {
    throw new Error(
      "댓글 저장 응답을 확인하지 못했어요. 다시 등록하기 전에 댓글을 새로고침해 주세요.",
    );
  }
}

export async function updateMeetingCommentApi(
  meetingId: string,
  meetingPlaceId: string,
  commentId: string,
  content: string,
): Promise<MeetingComment> {
  const validId = parseId(commentId);

  const data = await request(
    meetingId,
    meetingPlaceId,
    `/${validId}`,
    "PATCH",
    { comment: validateContent(content) },
  );

  try {
    const comment = parseComment(data);

    if (comment.commentId !== validId) {
      throw new Error("댓글 ID 불일치");
    }

    return comment;
  } catch {
    throw new Error(
      "댓글 수정 응답을 확인하지 못했어요. 댓글을 새로고침해 주세요.",
    );
  }
}

export async function deleteMeetingCommentApi(
  meetingId: string,
  meetingPlaceId: string,
  commentId: string,
): Promise<void> {
  await request(
    meetingId,
    meetingPlaceId,
    `/${parseId(commentId)}`,
    "DELETE",
  );
}