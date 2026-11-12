package com.example.gather.dto;

public record MeetingJoinResponse(
        Long memberId,
        boolean guest,
        String participantName,
        String participantToken
) { }
