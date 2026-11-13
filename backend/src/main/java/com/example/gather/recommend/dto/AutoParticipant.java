package com.example.gather.recommend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;

public record AutoParticipant(
        @NotBlank String participantId,
        String origin,
        Double lat,
        Double lng,
        @PositiveOrZero double timeImportance,
        @PositiveOrZero double transferImportance,
        @PositiveOrZero double costImportance
) {}
