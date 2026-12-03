package com.example.gather.controller;

import com.example.gather.dto.*;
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

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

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

    @GetMapping("/my")
    public ResponseEntity<?> getMyMeetings(
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        // 인증 정보가 없는 경우
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("인증이 필요합니다.");
        }

        // 1. 회원: 가입한 모든 모임 조회
        if (principal.isUser()) {
            List<Map<String, Object>> meetings =
                    meetingMembersRepository
                            .findAllByUser_Id(principal.id())
                            .stream()
                            .map(member -> {
                                Meetings meeting = member.getMeeting();

                                return Map.<String, Object>of(
                                        "meetingId", meeting.getId(),
                                        "title", meeting.getTitle(),
                                        "createdAt", meeting.getCreated_at()
                                );
                            })
                            .toList();

            return ResponseEntity.ok(meetings);
        }

        // 2. 비회원: 토큰에 연결된 모임 조회
        if (principal.isGuest()) {
            var member = meetingMembersRepository.findById(principal.id())
                    .filter(m -> m.getMeeting().getId().equals(principal.meetingId()));

            if (member.isEmpty()) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body("유효하지 않은 참여자 인증입니다.");
            }

            Meetings meeting = member.get().getMeeting();

            List<Map<String, Object>> meetings = List.of(
                    Map.<String, Object>of(
                            "meetingId", meeting.getId(),
                            "title", meeting.getTitle(),
                            "createdAt", meeting.getCreated_at()
                    )
            );

            return ResponseEntity.ok(meetings);
        }

        // 그 외 인증 타입
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body("인증이 필요합니다.");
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


    // 참여자 목록 조회
    @Transactional(readOnly = true)
    @GetMapping("/{meetingId}/members")
    public List<MeetingMemberResponse> getMeetingMembers(
            @PathVariable Long meetingId) {

        // 1. 모임 존재 여부 확인
        if (!meetingsRepository.existsById(meetingId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "모임을 찾을 수 없습니다."
            );
        }

        // 2. 해당 모임의 참여자 목록 조회
        return meetingMembersRepository.findAllByMeeting_Id(meetingId)
                .stream()
                .map(member -> new MeetingMemberResponse(
                        member.getId(),
                        member.getUser() != null
                                ? member.getUser().getId() : null,
                        member.getUser() != null
                                ? member.getUser().getName()
                                : member.getDisplayName(),
                        Boolean.TRUE.equals(member.getIsOwner()),
                        member.getDepartureName(),
                        member.getLatitude(),
                        member.getLongitude(),
                        member.getJoinedAt()
                ))
                .toList();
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

    // 초대 코드로 모임 참여 (로그인 / 비로그인 공통)
    @Transactional
    @PostMapping("/join")
    public ResponseEntity<MeetingJoinResponse> joinMeeting(
            @RequestBody MeetingJoinRequest request,
            @AuthenticationPrincipal AuthPrincipal principal) {

        // 1. 초대 코드 확인
        if (request == null || request.getInviteCode() == null
                || request.getInviteCode().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "초대 코드를 입력해 주세요.");
        }

        // 2. 초대 코드로 모임 조회
        String inviteCode = request.getInviteCode().trim();

        Meetings meeting = meetingsRepository.findByInviteCode(inviteCode)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "유효하지 않은 초대 코드입니다."));

        Long meetingId = meeting.getId();

        // 3. 로그인 사용자: 이미 참여했으면 기존 멤버 반환
        if (principal != null && principal.isUser()) {
            Users user = userRepository.findById(principal.id())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.UNAUTHORIZED, "사용자를 찾을 수 없습니다."));

            MeetingMembers member = meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(meetingId, user.getId())
                    .orElseGet(() -> meetingMembersRepository.save(
                            MeetingMembers.createMember(meeting, user, false)));

            return ResponseEntity.ok(
                    new MeetingJoinResponse(
                            meetingId,
                            member.getId(),
                            false,
                            null,
                            null
                    )
            );
        }

        // 4. 기존 게스트 토큰이 있는 경우: 중복 생성 방지
        if (principal != null && principal.isGuest()
                && meetingId.equals(principal.meetingId())) {

            MeetingMembers member = meetingMembersRepository.findById(principal.id())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.UNAUTHORIZED, "참여 정보를 찾을 수 없습니다."));

            return ResponseEntity.ok(new MeetingJoinResponse(
                    meetingId,
                    member.getId(),
                    true,
                    member.getParticipantName(),
                    null
            ));
        }

        // 5. 신규 게스트
        String name = request.getParticipantName();

        if (name == null || name.isBlank()) {
            long guestCount =
                    meetingMembersRepository.countByMeeting_IdAndUserIsNull(meetingId);
            name = "익명" + (guestCount + 1);
        } else if (name.length() > 20) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "이름은 20자 이하로 입력해 주세요.");
        }

        name = name.trim();

        // 6. 비회원 참여자 토큰 생성
        String rawToken = ParticipantTokenUtil.generateToken();
        String hashedToken = ParticipantTokenUtil.hashToken(rawToken);

        MeetingMembers guest = meetingMembersRepository.save(
                MeetingMembers.createGuest(meeting, name, hashedToken));

        return ResponseEntity.status(HttpStatus.CREATED).body(
                new MeetingJoinResponse(
                        meetingId,
                        guest.getId(),
                        true,
                        guest.getParticipantName(),
                        rawToken
                )
        );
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

    // 참여자 가능한 날짜 및 시간 저장 및 수정
    @PutMapping("/{meetingId}/availability")
    public ResponseEntity<?> saveAvailability(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody AvailabilityRequest request
    ) {
        // 1. 참여자 인증 확인
        if (principal == null
                || (!principal.isUser() && !principal.isGuest())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        try {
            Long userId = principal.isUser() ? principal.id() : null;
            Long guestMemberId = principal.isGuest() ? principal.id() : null;

            // 2. Service에 일정 저장 요청
            meetingService.saveAvailability(
                    meetingId,
                    userId,
                    guestMemberId,
                    request
            );

            // 3. 저장 성공 응답
            return ResponseEntity.ok(Map.of(
                    "message", "가능한 일정이 저장되었습니다."
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 현재 프론트 연동용: 로그인 사용자가 참여한 모임의 일정 조회
    @GetMapping("/{meetingId}/availability")
    public ResponseEntity<AvailabilityResponse> getAvailability(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        if (principal == null || !principal.isUser()) {
            throw new IllegalArgumentException("로그인이 필요한 서비스입니다.");
        }

        AvailabilityResponse response =
                meetingService.getAvailability(meetingId, principal.id());

        return ResponseEntity.ok(response);
    }

    // 전체 참여자별 가능 일정 조회 (회원 + 비회원)
    @GetMapping("/{meetingId}/availability/all")
    public ResponseEntity<?> getAllAvailability(
            @PathVariable Long meetingId
    ) {
        try {
            List<MeetingAvailabilityResponse> result =
                    meetingService.getAvailability(meetingId);

            return ResponseEntity.ok(Map.of(
                    "meetingId", meetingId,
                    "availabilities", result
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 모임 전체 공통 일정 조회
    @GetMapping("/{meetingId}/common-availability")
    public ResponseEntity<?> getCommonAvailability(
            @PathVariable Long meetingId
    ) {
        try {
            CommonAvailabilityResponse result =
                    meetingService.getCommonAvailability(meetingId);

            return ResponseEntity.ok(result);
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

    // 모임 나가기
    @DeleteMapping("/{meetingId}/leave")
    public ResponseEntity<?> leaveMeeting(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        // 1. 참여자 인증 확인
        if (principal == null
                || (!principal.isUser() && !principal.isGuest())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("참여자 인증이 필요합니다.");
        }

        try {
            MeetingMembers member;

            // 2. 로그인 참여자 확인
            if (principal.isUser()) {
                member = meetingMembersRepository
                        .findByMeeting_IdAndUser_Id(meetingId, principal.id())
                        .orElseThrow(() ->
                                new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

            } else {
                // 3. 비회원 참여자 확인
                if (!meetingId.equals(principal.meetingId())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body("해당 모임의 참여자가 아닙니다.");
                }

                member = meetingMembersRepository
                        .findByIdAndMeeting_Id(principal.id(), meetingId)
                        .orElseThrow(() ->
                                new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));
            }

            // 4. Service에서 모임 나가기 처리
            meetingService.leaveMeeting(meetingId, member.getId());

            return ResponseEntity.ok(Map.of(
                    "message", "모임에서 나갔습니다."
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 모임 초대 코드 발급 및 재발급 (모임장 전용)
    @PostMapping("/{meetingId}/invite")
    public ResponseEntity<?> generateInviteCode(
            @PathVariable Long meetingId,
            @AuthenticationPrincipal AuthPrincipal principal
    ) {
        // 1. 로그인 여부 확인
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("로그인이 필요합니다.");
        }

        // 2. 비회원은 초대 코드 발급 불가
        if (principal.isGuest()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("모임장만 초대 코드를 발급할 수 있습니다.");
        }

        // 3. 회원인지 확인
        if (!principal.isUser()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("초대 코드 발급 권한이 없습니다.");
        }

        try {
            // 4. Service에서 초대 코드 생성 및 저장
            String inviteCode = meetingService.generateInviteCode(
                    meetingId,
                    principal.id()
            );

            // 5. 생성된 초대 코드 반환
            return ResponseEntity.ok(Map.of(
                    "meetingId", meetingId,
                    "inviteCode", inviteCode
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(e.getMessage());
        }
    }
}
