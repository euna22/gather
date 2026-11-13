package com.example.gather.recommend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;

public record ParticipantPreference(
        @NotBlank String participantId,
        @PositiveOrZero double timeImportance,
        @PositiveOrZero double transferImportance,
        @PositiveOrZero double costImportance
) {
}
