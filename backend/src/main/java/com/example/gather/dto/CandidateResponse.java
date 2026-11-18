package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@NoArgsConstructor
public class CandidateResponse {

    private Long regionId;
    private Long meetingId;
    private String regionName;
    private BigDecimal latitude;
    private BigDecimal longitude;

    public CandidateResponse(Long regionId, Long meetingId, String regionName, BigDecimal latitude, BigDecimal longitude) {

        this.regionId = regionId;
        this.meetingId = meetingId;
        this.regionName = regionName;
        this.latitude = latitude;
        this.longitude = longitude;
    }
}
