package com.example.gather.controller;

import com.example.gather.dto.CommentsRequest;
import com.example.gather.dto.CommentsResponse;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import com.example.gather.service.CommentsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meetings/{meetingId}/places/{meetingPlaceId}/comments")
@RequiredArgsConstructor
public class CommentsController {

    private final CommentsService commentsService;
    private final MeetingAccessValidator meetingAccessValidator;

    @PostMapping
    public ResponseEntity<CommentsResponse> createComment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId,
            @Valid @RequestBody CommentsRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(commentsService.createComment(principal.id(), meetingId, meetingPlaceId, request));
    }

    @GetMapping
    public ResponseEntity<List<CommentsResponse>> getComments(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(commentsService.getComments(principal.id(), meetingId, meetingPlaceId));
    }

    @PatchMapping("/{commentId}")
    public ResponseEntity<CommentsResponse> updateComment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId,
            @PathVariable Long commentId,
            @Valid @RequestBody CommentsRequest request) {

        meetingAccessValidator.validate(principal, meetingId);

        return ResponseEntity.ok(commentsService.updateComment(principal.id(), meetingId, meetingPlaceId, commentId, request));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<Map<String, String>> deleteComment(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @PathVariable Long meetingPlaceId,
            @PathVariable Long commentId) {

        meetingAccessValidator.validate(principal, meetingId);
        commentsService.deleteComment(principal.id(), meetingId, meetingPlaceId, commentId);

        return ResponseEntity.ok(Map.of("message", "댓글이 삭제되었습니다."));
    }
}
