package com.example.gather.recommend.dto;

public record GroupWeights(
        double avgTime,
        double maxTime,
        double avgTransfers,
        double avgCost
) {}
