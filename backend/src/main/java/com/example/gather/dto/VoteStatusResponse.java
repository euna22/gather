package com.example.gather.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class VoteStatusResponse {

    private Long meetingId;
    private String voteStatus;
    private long totalVotes;
    private List<RegionVoteResponse> regions;

    public VoteStatusResponse(Long meetingId, String name, long totalVotes, List<RegionVoteResponse> regionResponses) {
        this.meetingId = meetingId;
        this.voteStatus = name;
        this.totalVotes = totalVotes;
        this.regions = regionResponses;
    }

    @Getter
    @AllArgsConstructor
    public static class RegionVoteResponse {
        Long regionId;
        String regionName;
        long voteCount;
        double votePercentage;
    }
}
