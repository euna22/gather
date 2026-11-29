package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class AvailabilityTimeRangeRequest {

    private Integer startMinute;
    private Integer endMinute;
}