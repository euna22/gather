package com.example.gather.controller;

import com.example.gather.dto.CandidateCreateRequest;
import com.example.gather.dto.CandidateResponse;
import com.example.gather.dto.CandidateUpdateRequest;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import com.example.gather.service.CandidateService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/meetings/{meetingId}/candidates")
public class CandidateController {

    private final CandidateService candidateService;
    private final MeetingAccessValidator meetingAccessValidator;

    @GetMapping
    public ResponseEntity<List<CandidateResponse>> getCandidates(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(candidateService.getCandidates(meetingId));
    }

    @PostMapping
    public ResponseEntity<CandidateResponse> createCandidate(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @RequestBody CandidateCreateRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        CandidateResponse response = candidateService.createCandidate(
                meetingId,
                principal.id(),
                request
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PatchMapping("{regionId}")
    public ResponseEntity<CandidateResponse> updateCandidate(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long regionId,
            @RequestBody CandidateUpdateRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        CandidateResponse response = candidateService.updateCandidate(
                meetingId,
                regionId,
                principal.id(),
                request
        );

        return ResponseEntity.ok(response);
    }

    @DeleteMapping("{regionId}")
    public ResponseEntity<Map<String, String>> deleteCandidate(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long regionId) {

        meetingAccessValidator.validate(principal, meetingId);

        candidateService.deleteCandidate(
                meetingId,
                regionId,
                principal.id()
        );

        return ResponseEntity.ok(Map.of("message", "후보 지역이 삭제되었습니다."));
    }
}
