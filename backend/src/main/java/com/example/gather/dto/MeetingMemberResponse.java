package com.example.gather.dto;

import java.time.LocalDateTime;

public record MeetingMemberResponse(
        Long memberId,
        Long userId,
        String participantName,
        boolean isOwner,
        String departureName,
        Double latitude,
        Double longitude,
        LocalDateTime joinedAt
) { }
