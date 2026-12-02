package com.example.gather.dto;

public record MeetingJoinResponse(
        Long meetingId,
        Long memberId,
        boolean guest,
        String participantName,
        String participantToken
) { }
