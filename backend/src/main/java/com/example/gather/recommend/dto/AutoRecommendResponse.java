package com.example.gather.recommend.dto;

import com.example.gather.recommend.model.GeoPoint;

import java.util.List;

public record AutoRecommendResponse(
        GeoPoint center,        // 중간 지점
        List<CandidateStation> candidates,  // 후보 역
        RecommendResponse recommendation    // TOPSIS 결과
) {}
