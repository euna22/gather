package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class AvailabilityRequest {

    private List<AvailabilityDateRequest> availabilities;
}