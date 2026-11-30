package com.example.gather.controller;


import com.example.gather.dto.ConfirmScheduleRequest;
import com.example.gather.dto.ConfirmScheduleResponse;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.security.MeetingAccessValidator;
import com.example.gather.service.MeetingSchedulesService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/meetings/{meetingId}/schedule/confirm")
public class MeetingScheduleController {

    private final MeetingSchedulesService meetingSchedulesService;
    private final MeetingAccessValidator meetingAccessValidator;

    @PutMapping
    public ResponseEntity<ConfirmScheduleResponse> confirmSchedule(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId,
            @RequestBody ConfirmScheduleRequest request) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 모임 주최자만 모임 일정 확정이 가능합니다.");
        } else {
            ConfirmScheduleResponse response = meetingSchedulesService.confirmSchedule(meetingId, principal.id(), request);
            return ResponseEntity.ok(response);
        }
    }

    @GetMapping
    public ResponseEntity<ConfirmScheduleResponse> getConfirmedSchedule(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        meetingAccessValidator.validate(principal, meetingId);

        ConfirmScheduleResponse response = meetingSchedulesService.getConfirmedSchedule(meetingId);

        return ResponseEntity.ok(response);
    }

    @DeleteMapping
    public ResponseEntity<Void> cancelConfirmedSchedule(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable Long meetingId) {

        if(principal == null) {
            throw new IllegalArgumentException("인증이 필요합니다.");
        } else if(principal.isGuest()) {
            throw new IllegalArgumentException("로그인한 모임 주최자만 모임 일정 취소가 가능합니다.");
        } else {
            meetingSchedulesService.cancelConfirmSchedule(meetingId, principal.id());
            return ResponseEntity.noContent().build();
        }
    }
}
