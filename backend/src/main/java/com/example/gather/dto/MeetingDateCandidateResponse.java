package com.example.gather.dto;

import com.example.gather.entity.MeetingDateCandidate;

import java.time.LocalDateTime;

public record MeetingDateCandidateResponse(
        Long candidateId,
        LocalDateTime candidateDatetime,
        long voteCount,
        boolean votedByMe
) {
    public static MeetingDateCandidateResponse from(
            MeetingDateCandidate candidate,
            long voteCount,
            boolean votedByMe
    ) {
        return new MeetingDateCandidateResponse(
                candidate.getId(),
                candidate.getCandidateDatetime(),
                voteCount,
                votedByMe
        );
    }
}
