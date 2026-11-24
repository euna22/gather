package com.example.gather.dto;

import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
public class CandidateRegionResponse {

    private Long id;
    private String regionName;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private Integer recommendationRank;
    private Boolean isRecommendation;
}
