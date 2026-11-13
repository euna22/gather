package com.example.gather.recommend.dto;

public record SavedCandidate(
        long regionId,
        String regionName,
        double lat,
        double lng,
        Integer rank, // is_recommendation=false면 null
        boolean recommended
) {}
