package com.example.gather.controller;

import com.example.gather.dto.MeetingDateCandidateRequest;
import com.example.gather.dto.MeetingDateCandidateResponse;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.service.MeetingDateVoteService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings/{meetingId}/date-candidates")
public class MeetingDateVoteController {

    private final MeetingDateVoteService meetingDateVoteService;

    public MeetingDateVoteController(
            MeetingDateVoteService meetingDateVoteService
    ) {
        this.meetingDateVoteService = meetingDateVoteService;
    }

    // 날짜 후보 추가
    @PostMapping
    public ResponseEntity<MeetingDateCandidateResponse> addCandidate(
            @PathVariable Long meetingId,
            @RequestBody MeetingDateCandidateRequest request,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        MeetingDateCandidateResponse response =
                meetingDateVoteService.addCandidate(
                        meetingId, request, principal
                );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 날짜 후보 조회
    @GetMapping
    public ResponseEntity<List<MeetingDateCandidateResponse>> getCandidates(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(
                meetingDateVoteService.getCandidates(meetingId, principal)
        );
    }

    // 날짜 후보 투표
    @PostMapping("/{candidateId}/votes")
    public ResponseEntity<Void> vote(
            @PathVariable Long meetingId,
            @PathVariable Long candidateId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        meetingDateVoteService.vote(meetingId, candidateId, principal);

        return ResponseEntity.ok().build();
    }

    // 날짜 후보 투표 취소
    @DeleteMapping("/{candidateId}/votes")
    public ResponseEntity<Void> cancelVote(
            @PathVariable Long meetingId,
            @PathVariable Long candidateId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        meetingDateVoteService.cancelVote(meetingId, candidateId, principal);

        return ResponseEntity.noContent().build();
    }
}
