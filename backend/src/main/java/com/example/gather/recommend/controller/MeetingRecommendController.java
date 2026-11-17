package com.example.gather.recommend.controller;

import com.example.gather.recommend.dto.MeetingRecommendResponse;
import com.example.gather.recommend.dto.RecommendOptions;
import com.example.gather.recommend.dto.SavedCandidate;
import com.example.gather.recommend.service.MeetingRecommendService;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings/{meetingId}/recommendations")
public class MeetingRecommendController {

    private final MeetingRecommendService meetingRecommendService;
    private final MeetingAccessValidator meetingAccessValidator;

    public MeetingRecommendController(MeetingRecommendService meetingRecommendService, MeetingAccessValidator meetingAccessValidator) {
        this.meetingRecommendService = meetingRecommendService;
        this.meetingAccessValidator = meetingAccessValidator;
    }

    @PostMapping
    public MeetingRecommendResponse recommend(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable long meetingId,
            @Valid @RequestBody(required = false) RecommendOptions options) {

        meetingAccessValidator.validate(principal, meetingId);

        return meetingRecommendService.recommend(meetingId, options);
    }

    @GetMapping
    public List<SavedCandidate> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return meetingRecommendService.getCandidates(meetingId);
    }
}
