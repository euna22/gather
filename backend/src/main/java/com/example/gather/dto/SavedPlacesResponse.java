package com.example.gather.dto;

import com.example.gather.entity.InputType;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@AllArgsConstructor
public class SavedPlacesResponse {

    private Long id;
    private InputType inputType;
    private String url;
    private String name;
    private String regionName;
    private String category;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String memo;
}
