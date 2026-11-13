package com.example.gather.recommend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record CandidateRegion(
        @NotBlank String regionName,
        @NotEmpty List<@Valid TravelLeg> legs
        ) {}
