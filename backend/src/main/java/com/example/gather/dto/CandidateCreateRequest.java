package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@NoArgsConstructor
public class CandidateCreateRequest {

    private String regionName;
    private BigDecimal latitude;
    private BigDecimal longitude;
}
