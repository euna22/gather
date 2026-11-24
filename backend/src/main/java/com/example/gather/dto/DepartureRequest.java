package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class DepartureRequest {

    private String departureName;
    private Double latitude;
    private Double longitude;
}
