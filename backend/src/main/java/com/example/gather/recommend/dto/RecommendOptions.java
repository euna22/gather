package com.example.gather.recommend.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record RecommendOptions(
        @DecimalMin("0.0") @DecimalMax("1.0") Double fairness,
        @Min(2) @Max(12) Integer maxCandidates
) {}
