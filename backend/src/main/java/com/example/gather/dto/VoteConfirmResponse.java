package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class VoteConfirmResponse {
    private Long meetingId;
    private Long confirmedRegionId;
    private String confirmedRegionName;
    private String voteStatus;

    public VoteConfirmResponse(Long meetingId, Long id, String regionName, String name) {
        this.meetingId = meetingId;
        this.confirmedRegionId = id;
        this.confirmedRegionName = regionName;
        this.voteStatus = name;
    }
}
