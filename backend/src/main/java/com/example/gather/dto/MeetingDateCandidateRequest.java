package com.example.gather.dto;

import java.time.LocalDateTime;

public record MeetingDateCandidateRequest(
        LocalDateTime candidateDatetime
) {
}