package com.example.gather.recommend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;

public record TravelLeg(
        @NotBlank String participantId,
        @PositiveOrZero double minutes,
        @PositiveOrZero double transfers,
        @PositiveOrZero double cost
) {}
