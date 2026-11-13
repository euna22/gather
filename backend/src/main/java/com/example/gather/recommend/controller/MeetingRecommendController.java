package com.example.gather.recommend.controller;

import com.example.gather.recommend.dto.MeetingRecommendResponse;
import com.example.gather.recommend.dto.RecommendOptions;
import com.example.gather.recommend.dto.SavedCandidate;
import com.example.gather.recommend.service.MeetingRecommendService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings/{meetingId}/recommendations")
public class MeetingRecommendController {

    private final MeetingRecommendService meetingRecommendService;

    public MeetingRecommendController(MeetingRecommendService meetingRecommendService) {
        this.meetingRecommendService = meetingRecommendService;
    }

    @PostMapping
    public MeetingRecommendResponse recommend(
            @PathVariable long meetingId,
            @Valid @RequestBody(required = false) RecommendOptions options) {
        return meetingRecommendService.recommend(meetingId, options);
    }

    @GetMapping
    public List<SavedCandidate> list(@PathVariable long meetingId) {
        return meetingRecommendService.getCandidates(meetingId);
    }
}
