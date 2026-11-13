package com.example.gather.controller;

import com.example.gather.dto.MeetingCreateRequest;
import com.example.gather.entity.Meetings;
import com.example.gather.service.MeetingService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingService meetingService;

    public MeetingController(MeetingService meetingService) {
        this.meetingService = meetingService;
    }


    @PostMapping
    public ResponseEntity<?> create(
            @RequestParam Long userId,
            @RequestBody MeetingCreateRequest request) {
        try {
            Meetings meetings = meetingService.createMeeting(userId, request);
            return ResponseEntity.ok(meetings);
        } catch(Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
