package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@NoArgsConstructor
public class PreferenceRequest {

    private BigDecimal timeWeight;
    private BigDecimal transferWeight;
    private BigDecimal costWeight;
}