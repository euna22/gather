package com.example.gather.recommend.controller;

import com.example.gather.recommend.dto.AutoRecommendRequest;
import com.example.gather.recommend.dto.AutoRecommendResponse;
import com.example.gather.recommend.dto.SavedCandidate;
import com.example.gather.recommend.service.AutoRegionRecommendService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings/test/recommendations")
public class AutoRecommendController {
    private final AutoRegionRecommendService autoRegionRecommendService;

    public AutoRecommendController(AutoRegionRecommendService autoRegionRecommendService) {
        this.autoRegionRecommendService = autoRegionRecommendService;
    }

    // 단 건 테스트용
    @PostMapping
    public AutoRecommendResponse recommend(
            @Valid @RequestBody AutoRecommendRequest request) {
        return autoRegionRecommendService.recommend(request);
    }
}
