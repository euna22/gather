const BACKEND_URL = "http://localhost:8080";

export type MeetingCreateResponse = {
    meetingId: number;
    title: string;
    createdAt: string;
};

export async function requestCreateMeeting(
    title: string
): Promise<MeetingCreateResponse> {
    const response = await fetch(`${BACKEND_URL}/api/meetings`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ title }),
    });

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `모임 생성 실패 (${response.status})`);
    }

    return response.json();
}
