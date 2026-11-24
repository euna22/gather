package com.example.gather.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class VoteResultResponse {

    private Long meetingId;
    private CandidateRegionResponse region;
}
