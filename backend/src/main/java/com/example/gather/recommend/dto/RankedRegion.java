package com.example.gather.recommend.dto;

public record RankedRegion(
        int rank,
        String regionName,
        double score,
        double avgMinutes,
        double maxMinutes,
        double avgTransfers,
        double avgCost
) {
}
