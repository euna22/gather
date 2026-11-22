package com.example.gather.controller;

import com.example.gather.dto.MeetingPlacesRequest;
import com.example.gather.dto.MeetingPlacesResponse;
import com.example.gather.dto.MeetingPlacesShareRequest;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import com.example.gather.service.MeetingPlacesService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meetings/{meetingId}/places")
@RequiredArgsConstructor
public class MeetingPlacesController {

    private final MeetingPlacesService meetingPlacesService;
    private final MeetingAccessValidator meetingAccessValidator;

    @PostMapping("/share")
    public ResponseEntity<List<MeetingPlacesResponse>> sharedPlaces(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @RequestBody MeetingPlacesShareRequest request) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return ResponseEntity.ok(meetingPlacesService.shareSavedPlaces(principal.id(),meetingId, request));
        }
    }

    @PostMapping
    public ResponseEntity<MeetingPlacesResponse> createPlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @RequestBody MeetingPlacesRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(meetingPlacesService.createMeetingPlace(principal.id(), meetingId, request));
    }

    @GetMapping
    public ResponseEntity<List<MeetingPlacesResponse>> getPlaces(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(meetingPlacesService.getMeetingPlaces(principal.id(), meetingId));
    }

    @GetMapping("/{meetingPlaceId}")
    public ResponseEntity<MeetingPlacesResponse> getOnePlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(meetingPlacesService.getOneMeetingPlace(principal.id(), meetingId, meetingPlaceId));
    }

    @PatchMapping("/{meetingPlaceId}")
    public ResponseEntity<MeetingPlacesResponse> updatePlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId,
            @RequestBody MeetingPlacesRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(meetingPlacesService.updateMeetingPlace(principal.id(), meetingId, meetingPlaceId, request));
    }

    @DeleteMapping("/{meetingPlaceId}")
    public ResponseEntity<Map<String, String>> deletePlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId) {

        meetingAccessValidator.validate(principal, meetingId);
        meetingPlacesService.deleteMeetingPlace(principal.id(), meetingId, meetingPlaceId);

        return ResponseEntity.ok(Map.of("message", "장소가 삭제되었습니다."));
    }
}
