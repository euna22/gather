
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY_PREFIX = "gather_participant_token_";
const TOKEN_INDEX_KEY = "gather_participant_token_meeting_ids";

async function readValue(key: string): Promise<string | null> {
    if (Platform.OS === "web") {
        return localStorage.getItem(key);
    }

    return SecureStore.getItemAsync(key);
}

async function writeValue(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
        localStorage.setItem(key, value);
        return;
    }

    await SecureStore.setItemAsync(key, value);
}

async function deleteValue(key: string): Promise<void> {
    if (Platform.OS === "web") {
        localStorage.removeItem(key);
        return;
    }

    await SecureStore.deleteItemAsync(key);
}

// 게스트 토큰 저장
export async function saveParticipantToken(
    meetingId: number,
    token: string,
): Promise<void> {
    if (!Number.isSafeInteger(meetingId) || meetingId <= 0 || !token) {
        throw new Error("모임 ID 또는 참여자 토큰이 올바르지 않습니다.");
    }

    await writeValue(`${TOKEN_KEY_PREFIX}${meetingId}`, token);

    const savedIds = await getParticipantMeetingIds();

    if (!savedIds.includes(meetingId)) {
        savedIds.push(meetingId);
        await writeValue(TOKEN_INDEX_KEY, JSON.stringify(savedIds));
    }
}

// 특정 모임의 게스트 토큰 조회
export async function getParticipantToken(
    meetingId: number,
): Promise<string | null> {
    return readValue(`${TOKEN_KEY_PREFIX}${meetingId}`);
}

// 저장된 게스트 모임 ID 목록 조회
export async function getParticipantMeetingIds(): Promise<number[]> {
    const raw = await readValue(TOKEN_INDEX_KEY);

    if (!raw) return [];

    try {
        const parsed: unknown = JSON.parse(raw);

        if (!Array.isArray(parsed)) return [];

        return parsed.filter(
            (id): id is number =>
                Number.isSafeInteger(id) && id > 0,
        );
    } catch {
        return [];
    }
}

// 저장된 모든 게스트 토큰 조회
export async function getAllParticipantTokens(): Promise<
    { meetingId: number; token: string }[]
> {
    const meetingIds = await getParticipantMeetingIds();

    const results = await Promise.all(
        meetingIds.map(async (meetingId) => {
            const token = await getParticipantToken(meetingId);

            if (!token) return null;

            return { meetingId, token };
        }),
    );

    return results.filter(
        (
            item,
        ): item is { meetingId: number; token: string } => item !== null,
    );
}

// 특정 모임의 게스트 토큰 삭제
export async function removeParticipantToken(
    meetingId: number,
): Promise<void> {
    await deleteValue(`${TOKEN_KEY_PREFIX}${meetingId}`);

    const savedIds = await getParticipantMeetingIds();
    const updatedIds = savedIds.filter((id) => id !== meetingId);

    await writeValue(TOKEN_INDEX_KEY, JSON.stringify(updatedIds));
}
