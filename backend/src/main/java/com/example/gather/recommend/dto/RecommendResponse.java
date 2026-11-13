package com.example.gather.recommend.dto;

import java.util.List;

public record RecommendResponse(
        GroupWeights weights,
        List<RankedRegion> ranking
) {}
