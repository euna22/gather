package com.example.gather.recommend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record RecommendRequest(
        @NotEmpty List<@Valid ParticipantPreference> participantPreferences,
        @NotEmpty List<@Valid CandidateRegion> candidates,
        @DecimalMin("0.0") @DecimalMax("1.0") Double fairness
) {}
