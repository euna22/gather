package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Getter
@NoArgsConstructor
public class AvailabilityDateRequest {

    private LocalDate date;
    private List<AvailabilityTimeRangeRequest> timeRanges;
}
