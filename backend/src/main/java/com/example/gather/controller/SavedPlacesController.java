package com.example.gather.controller;

import com.example.gather.dto.SavedPlacesRequest;
import com.example.gather.dto.SavedPlacesResponse;
import com.example.gather.entity.SavedPlaces;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.service.SavedPlacesService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/places")
@RequiredArgsConstructor
public class SavedPlacesController {

    private final SavedPlacesService savedPlacesService;

    @PostMapping
    public ResponseEntity<SavedPlacesResponse> savedPlaces(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody SavedPlacesRequest request) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return ResponseEntity.ok(savedPlacesService.savedPlace(principal.id(), request));
        }
    }

    @GetMapping
    public ResponseEntity<List<SavedPlacesResponse>> getPlaces(
            @AuthenticationPrincipal AuthPrincipal principal) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return ResponseEntity.ok(savedPlacesService.getSavedPlaces(principal.id()));
        }
    }

    @GetMapping("{placeId}")
    public ResponseEntity<SavedPlacesResponse> getOnePlaces(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long placeId) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return ResponseEntity.ok(savedPlacesService.getOneSavedPlace(principal.id(), placeId));
        }
    }

    @PatchMapping("{placeId}")
    public ResponseEntity<SavedPlacesResponse> updatePlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long placeId,
            @RequestBody SavedPlacesRequest request) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            return ResponseEntity.ok(savedPlacesService.updateSavedPlace(principal.id(), placeId, request));
        }
    }

    @DeleteMapping("{placeId}")
    public ResponseEntity<Map<String, String>> deletePlace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long placeId) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 사용자만 이용할 수 있습니다.");
        } else {
            savedPlacesService.deleteSavedPlace(principal.id(), placeId);
            return ResponseEntity.ok(Map.of("message", "저장한 장소가 삭제되었습니다."));
        }
    }
}
