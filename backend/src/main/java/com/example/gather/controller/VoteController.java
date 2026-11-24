package com.example.gather.controller;

import com.example.gather.dto.VoteConfirmResponse;
import com.example.gather.dto.VoteRequest;
import com.example.gather.dto.VoteResultResponse;
import com.example.gather.dto.VoteStatusResponse;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import com.example.gather.service.VoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/meetings/{meetingId}/votes")
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;
    private final MeetingAccessValidator meetingAccessValidator;

    @PostMapping("/start")
    public ResponseEntity<Void> startVoting(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);
        voteService.startVoting(meetingId, principal.id());

        return ResponseEntity.ok().build();
    }

    @PostMapping
    public ResponseEntity<Void> vote(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @Valid @RequestBody VoteRequest request) {

        meetingAccessValidator.validate(principal, meetingId);
        voteService.vote(meetingId, principal.id(), request);

        return ResponseEntity.ok().build();
    }

    @GetMapping
    public ResponseEntity<VoteStatusResponse> getVoteStatus(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(voteService.getVoteStatus(meetingId));
    }

    @PostMapping("/confirm")
    public ResponseEntity<VoteConfirmResponse> confirmVoting(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(voteService.confirmVoting(meetingId, principal.id()));
    }

    @GetMapping("/result")
    public ResponseEntity<VoteResultResponse> getVoteResult(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(voteService.getVoteResult(meetingId, principal.id()));
    }
}
