package com.example.gather.controller;

import com.example.gather.dto.PlaceUrlAnalysisRequest;
import com.example.gather.dto.PlaceUrlAnalysisResponse;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.service.PlaceUrlAnalysisService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/places")
@RequiredArgsConstructor
public class PlaceUrlAnalysisController {

    private final PlaceUrlAnalysisService placeUrlAnalysisService;

    @PostMapping("/analyze-url")
    public PlaceUrlAnalysisResponse analyzeUrl(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody PlaceUrlAnalysisRequest request) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return placeUrlAnalysisService.analyzeUrl(
                    request.getUrl()
            );
        }
    }
}