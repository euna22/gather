package com.example.gather.recommend.dto;

public record CandidateStation(
        String regionName,
        double lat,
        double lng,
        int lineCount
) {}
