package com.example.gather.recommend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

public record AutoRecommendRequest(
        @NotEmpty @Size(max = 10) List<@Valid AutoParticipant> participants,
        @DecimalMin("0.0") @DecimalMax("1.0") Double fairness,
        @Min(2) @Max(12) Integer maxCandidates
) {}
