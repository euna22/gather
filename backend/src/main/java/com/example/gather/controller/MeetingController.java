package com.example.gather.controller;

import com.example.gather.dto.MeetingJoinRequest;
import com.example.gather.entity.Meetings;
import com.example.gather.repository.MeetingRepository;
import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meetings")
@RequiredArgsConstructor
public class MeetingController {

    private final MeetingRepository meetingRepository;

    // 비회원도 모임 목록 조회 가능
    @GetMapping
    public List<Map<String, Object>> getMeetings() {

        return meetingRepository.findAll()
                .stream()
                .map(meeting -> Map.<String, Object>of(
                        "meetingId", meeting.getId(),
                        "title", meeting.getTitle(),
                        "createdAt", meeting.getCreated_at()
                ))
                .toList();
    }

    // 비회원도 특정 모임 조회 가능
    @GetMapping("/{meetingId}")
    public Map<String, Object> getMeeting(
            @PathVariable Long meetingId) {

        Meetings meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "모임을 찾을 수 없습니다."
                ));

        return Map.of(
                "meetingId", meeting.getId(),
                "title", meeting.getTitle(),
                "createdAt", meeting.getCreated_at()
        );
    }

    // 모임 참여 요청
    @PostMapping("/join")
    public ResponseEntity<String> joinMeeting(
            @RequestBody MeetingJoinRequest request) {

        return ResponseEntity.ok("참여 요청 성공");
    }
}
