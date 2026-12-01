
import { BACKEND_URL } from "@/config/api";

export type Meeting = {
    id: string;
    title: string;
    participantCount: number | null;
};

export type MeetingCreateResponse = {
    meetingId: number;
    inviteCode?: string;
    title?: string;
    createdAt?: string;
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

    throw new Error("모임 ID의 응답 형식을 확인해 주세요.");
}

function parseMeeting(value: unknown): Meeting {
    if (!isRecord(value) || typeof value.title !== "string") {
        throw new Error("모임 응답 형식을 확인해 주세요.");
    }

    const count = value.participantCount;

    if (
        count != null &&
        (
            typeof count !== "number" ||
            !Number.isSafeInteger(count) ||
            count < 0
        )
    ) {
        throw new Error("참여자 수의 응답 형식을 확인해 주세요.");
    }

    return {
        id: parseId(value.meetingId),
        title: value.title,
        participantCount: count == null ? null : count as number,
    };
}

async function readResponse(response: Response): Promise<unknown> {
    const raw = await response.text();

    let data: unknown = null;

    try {
        data = raw ? JSON.parse(raw) : null;
    } catch {
        // JSON이 아닌 오류 응답도 아래에서 처리합니다.
    }

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error("로그인이 필요해요. 다시 로그인해 주세요.");
        }

        if (response.status === 403) {
            throw new Error("이 요청을 처리할 권한이 없어요.");
        }

        if (response.status === 404) {
            throw new Error("모임을 찾을 수 없어요.");
        }

        let message = "";

        if (isRecord(data)) {
            for (const key of ["detail", "message"]) {
                const value = data[key];

                if (typeof value === "string" && value.trim()) {
                    message = value.trim();
                    break;
                }
            }
        } else if (!raw.includes("<")) {
            message = typeof data === "string" ? data : raw.trim();
        }

        throw new Error(
            message && message.length <= 300
                ? message
                : `모임 요청에 실패했어요. (${response.status})`,
        );
    }

    if (data === null) {
        throw new Error("서버 응답을 확인하지 못했어요.");
    }

    return data;
}

// POST /api/meetings
// 인증: 로그인 쿠키
// Body: { title }
// Response: { meetingId, inviteCode }
export async function requestCreateMeeting(
    title: string,
): Promise<MeetingCreateResponse> {
    let response: Response;

    try {
        response = await fetch(`${BACKEND_URL}/api/meetings`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({ title }),
        });
    } catch {
        throw new Error(
            "생성 응답을 받지 못했어요. 이미 저장됐을 수 있으니 다시 생성하기 전에 확인해 주세요.",
        );
    }

    const data = await readResponse(response);

    if (!isRecord(data)) {
        throw new Error("모임 생성 응답 형식을 확인해 주세요.");
    }

    const meetingId = data.meetingId;

    if (
        typeof meetingId !== "number" ||
        !Number.isSafeInteger(meetingId) ||
        meetingId <= 0
    ) {
        throw new Error("모임 ID의 응답 형식을 확인해 주세요.");
    }

    return {
        meetingId,
        ...(typeof data.inviteCode === "string"
            ? { inviteCode: data.inviteCode }
            : {}),
        ...(typeof data.title === "string"
            ? { title: data.title }
            : {}),
        ...(typeof data.createdAt === "string"
            ? { createdAt: data.createdAt }
            : {}),
    };
}

// 기존 화면 호출과의 호환용
// 두 번째 인자는 사용하지 않습니다.
export async function createMeetingApi(
    meetingName: string,
    _userId?: number,
): Promise<Meeting> {
    const title = meetingName.trim();

    if (!title || title.length > 30) {
        throw new Error("일정 이름은 1~30자로 입력해 주세요.");
    }

    const result = await requestCreateMeeting(title);

    return {
        id: String(result.meetingId),
        title: result.title ?? title,
        participantCount: null,
    };
}

// POST /api/meetings/join
// 초대 코드로 모임 참여 (로그인 / 비로그인 공통)

export type MeetingJoinResponse = {
    meetingId: number;
    memberId: number;
    guest: boolean;
    participantName: string | null;
    participantToken: string | null;
};

export async function joinMeetingApi(
    inviteCode: string,
    participantToken?: string,
): Promise<MeetingJoinResponse> {
    const code = inviteCode.trim();

    if (!code) {
        throw new Error("초대 코드를 입력해 주세요.");
    }

    let response: Response;

    try {
        response = await fetch(`${BACKEND_URL}/api/meetings/join`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                ...(participantToken
                    ? { "X-Participant-Token": participantToken }
                    : {}),
            },
            body: JSON.stringify({
                inviteCode: code,
            }),
        });
    } catch {
        throw new Error("서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.");
    }

    const data = await readResponse(response);

    if (!isRecord(data)) {
        throw new Error("모임 참여 응답 형식을 확인해 주세요.");
    }

    const meetingId = data.meetingId;
    const memberId = data.memberId;

    if (
        typeof meetingId !== "number" ||
        !Number.isSafeInteger(meetingId) ||
        meetingId <= 0
    ) {
        throw new Error("모임 ID 응답이 올바르지 않아요.");
    }

    if (
        typeof memberId !== "number" ||
        !Number.isSafeInteger(memberId) ||
        memberId <= 0
    ) {
        throw new Error("참여자 ID 응답이 올바르지 않아요.");
    }

    if (typeof data.guest !== "boolean") {
        throw new Error("참여자 유형 응답이 올바르지 않아요.");
    }

    return {
        meetingId,
        memberId,
        guest: data.guest,
        participantName:
            typeof data.participantName === "string"
                ? data.participantName
                : null,
        participantToken:
            typeof data.participantToken === "string"
                ? data.participantToken
                : null,
    };
}
