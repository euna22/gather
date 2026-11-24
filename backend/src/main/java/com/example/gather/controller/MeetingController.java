package com.example.gather.controller;

import com.example.gather.dto.MeetingCreateRequest;
import com.example.gather.dto.MeetingJoinRequest;
import com.example.gather.dto.MeetingJoinResponse;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.service.MeetingService;
import com.example.gather.util.ParticipantTokenUtil;
import lombok.RequiredArgsConstructor;
import com.example.gather.dto.MeetingUpdateRequest;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.example.gather.dto.DepartureRequest;
import com.example.gather.dto.PreferenceRequest;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meetings")
@RequiredArgsConstructor
public class MeetingController {

    private final MeetingsRepository meetingsRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final UserRepository userRepository;
    private final MeetingService meetingService;

    // 비회원도 모임 목록 조회 가능
    @GetMapping
    public List<Map<String, Object>> getMeetings() {

        return meetingsRepository.findAll()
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

        Meetings meeting = meetingsRepository.findById(meetingId)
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

    // 모임 생성
    @PostMapping
    public ResponseEntity<?> create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody MeetingCreateRequest request) {

        // 로그인한 회원만 모임 생성 가능
        if (principal == null || !principal.isUser()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("로그인이 필요합니다.");
        }

        try {
            Meetings meeting = meetingService.createMeeting(principal.id(), request);

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "meetingId", meeting.getId(),
                    "title", meeting.getTitle(),
                    "createdAt", meeting.getCreated_at()
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 모임 참여 (로그인 / 비로그인 공통)
    @Transactional
    @PostMapping("/{meetingId}/join")
    public ResponseEntity<MeetingJoinResponse> joinMeeting(
            @PathVariable Long meetingId,
            @RequestBody(required = false) MeetingJoinRequest request,
            @AuthenticationPrincipal AuthPrincipal principal) {

        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "모임을 찾을 수 없습니다."));

        // 1. 로그인 사용자: 이미 참여했으면 기존 멤버 반환
        if (principal != null && principal.isUser()) {
            Users user = userRepository.findById(principal.id())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.UNAUTHORIZED, "사용자를 찾을 수 없습니다."));

            MeetingMembers member = meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(meetingId, user.getId())
                    .orElseGet(() -> meetingMembersRepository.save(
                            MeetingMembers.createMember(meeting, user, false)));

            return ResponseEntity.ok(
                    new MeetingJoinResponse(member.getId(), false, null, null));
        }

        // 2. 기존 게스트 토큰이 있는 경우: 중복 생성 방지
        if (principal != null && principal.isGuest()
                && meetingId.equals(principal.meetingId())) {
            MeetingMembers member = meetingMembersRepository.findById(principal.id())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.UNAUTHORIZED, "참여 정보를 찾을 수 없습니다."));

            return ResponseEntity.ok(new MeetingJoinResponse(
                    member.getId(), true, member.getParticipantName(), null));
        }

        // 3. 신규 게스트
        String name = request == null ? null : request.getParticipantName();

        if (name == null || name.isBlank()) {
            long guestCount = meetingMembersRepository.countByMeeting_IdAndUserIsNull(meetingId);
            name = "익명" + (guestCount + 1);
        } else if (name.length() > 20) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "이름은 20자 이하로 입력해 주세요.");
        }
        name = name.trim();

        String rawToken = ParticipantTokenUtil.generateToken();
        String hashedToken = ParticipantTokenUtil.hashToken(rawToken);

        MeetingMembers guest = meetingMembersRepository.save(
                MeetingMembers.createGuest(meeting, name, hashedToken));

        return ResponseEntity.status(HttpStatus.CREATED).body(
                new MeetingJoinResponse(
                        guest.getId(), true, guest.getParticipantName(), rawToken));
    }

    // 참여자 출발지 저장 및 수정
    @PutMapping("/{meetingId}/departure")
    public ResponseEntity<?> updateDeparture(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody DepartureRequest request
    ) {
        if (principal == null
                || (!principal.isUser() && !principal.isGuest())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        try {
            Long userId = principal.isUser() ? principal.id() : null;
            Long guestMemberId = principal.isGuest() ? principal.id() : null;

            meetingService.updateDeparture(
                    meetingId,
                    userId,
                    guestMemberId,
                    request
            );

            return ResponseEntity.ok(Map.of(
                    "message", "출발지가 저장되었습니다."
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 참여자 이동 선호도 저장 및 수정
    @PutMapping("/{meetingId}/preferences")
    public ResponseEntity<?> updatePreferences(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody PreferenceRequest request
    ) {
        if (principal == null
                || (!principal.isUser() && !principal.isGuest())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        try {
            Long userId = principal.isUser() ? principal.id() : null;
            Long guestMemberId = principal.isGuest() ? principal.id() : null;

            meetingService.updatePreferences(
                    meetingId,
                    userId,
                    guestMemberId,
                    request
            );

            return ResponseEntity.ok(Map.of(
                    "message", "이동 선호도가 저장되었습니다."
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 일정 수정 (모임장 전용)
    @PatchMapping("/{meetingId}")
    public ResponseEntity<?> updateMeeting(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody MeetingUpdateRequest request
    ) {
        // 1. 인증 여부 확인
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        // 2. 비회원은 모임 제목 수정 권한 없음
        if (principal.isGuest()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("모임장만 일정을 수정할 수 있습니다.");
        }

        // 3. 회원만 수정 요청 가능
        if (!principal.isUser()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("일정 수정 권한이 없습니다.");
        }

        try {
            // 2. Service에서 일정 수정
            Meetings meeting = meetingService.updateMeeting(
                    meetingId,
                    principal.id(),
                    request
            );

            // 3. 수정 결과 반환
            return ResponseEntity.ok(Map.of(
                    "meetingId", meeting.getId(),
                    "title", meeting.getTitle(),
                    "createdAt", meeting.getCreated_at()
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 모임 삭제 (모임장 전용)
    @DeleteMapping("/{meetingId}")
    public ResponseEntity<?> deleteMeeting(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        // 1. 인증 여부 확인
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        // 2. 비회원은 모임 삭제 권한 없음
        if (principal.isGuest()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("모임장만 일정을 삭제할 수 있습니다.");
        }

        // 3. 회원만 삭제 요청 가능
        if (!principal.isUser()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("일정 삭제 권한이 없습니다.");
        }

        try {
            // 4. Service에서 삭제 및 모임장 권한 확인
            meetingService.deleteMeeting(
                    meetingId,
                    principal.id()
            );

            // 5. 삭제 성공 응답
            return ResponseEntity.ok(Map.of(
                    "message", "일정이 삭제되었습니다."
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
