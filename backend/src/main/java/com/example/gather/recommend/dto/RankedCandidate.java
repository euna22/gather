package com.example.gather.recommend.dto;

public record RankedCandidate(
        int rank,
        String regionName,
        double lat,
        double lng,
        double score,
        double avgMinutes,
        double maxMinutes,
        double avgTransfers,
        double avgCost
) {}
