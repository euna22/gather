package com.example.gather.dto;

import com.example.gather.entity.InputType;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@NoArgsConstructor
public class MeetingPlacesRequest {

    private InputType inputType;
    private String url;
    private String name;
    private String regionName;
    private String category;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String memo;
}
