package com.example.gather.dto;

import java.time.LocalDate;
import java.util.List;

public record AvailabilityResponse(
        List<ParticipantResponse> participants,
        List<DateAvailabilityResponse> myAvailabilities,
        boolean currentUserIsOwner
) {

    public record ParticipantResponse(
            Long memberId,
            String name,
            boolean isMe,
            boolean isOwner,
            List<DateAvailabilityResponse> availabilities
    ) {}

    public record DateAvailabilityResponse(
            LocalDate date,
            List<TimeRangeResponse> timeRanges
    ) {}

    public record TimeRangeResponse(
            Integer startMinute,
            Integer endMinute
    ) {}
}