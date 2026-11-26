package com.example.gather.dto;

import com.example.gather.entity.InputType;
import lombok.Builder;
import lombok.Getter;
import lombok.ToString;

import java.math.BigDecimal;

@Getter
@Builder
@ToString
public class PlaceUrlAnalysisResponse {

    private InputType inputType;
    private String url;
    private String name;
    private String regionName;
    private String category;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String memo;
}
