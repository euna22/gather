package com.example.gather.service;

import com.example.gather.dto.*;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.gather.repository.RegionVotesRepository;
import com.example.gather.repository.CandidateRegionsRepository;
import com.example.gather.util.InviteCodeUtil;
import com.example.gather.repository.MeetingAvailabilityRepository;
import com.example.gather.entity.MeetingAvailability;
import com.example.gather.repository.MeetingDateVoteRepository;
import com.example.gather.dto.MeetingAvailabilityResponse;
import com.example.gather.dto.CommonAvailabilityResponse;
import com.example.gather.repository.MeetingDateCandidateRepository;
import com.example.gather.util.ParticipantTokenUtil;
import com.example.gather.security.AuthPrincipal;
import com.example.gather.repository.CommentsRepository;
import com.example.gather.repository.MeetingPlacesRepository;
import com.example.gather.repository.MeetingSchedulesRepository;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class MeetingService {

    private final UserRepository userRepository;
    private final MeetingsRepository meetingsRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final RegionVotesRepository regionVotesRepository;
    private final CandidateRegionsRepository candidateRegionsRepository;
    private final MeetingAvailabilityRepository meetingAvailabilityRepository;
    private final MeetingDateVoteRepository meetingDateVoteRepository;
    private final MeetingDateCandidateRepository meetingDateCandidateRepository;
    private final CommentsRepository commentsRepository;
    private final MeetingPlacesRepository meetingPlacesRepository;
    private final MeetingSchedulesRepository meetingSchedulesRepository;

    public MeetingService(
            UserRepository userRepository,
            MeetingsRepository meetingsRepository,
            MeetingMembersRepository meetingMembersRepository,
            RegionVotesRepository regionVotesRepository,
            CandidateRegionsRepository candidateRegionsRepository,
            MeetingAvailabilityRepository meetingAvailabilityRepository,
            MeetingDateVoteRepository meetingDateVoteRepository,
            MeetingDateCandidateRepository meetingDateCandidateRepository,
            CommentsRepository commentsRepository,
            MeetingPlacesRepository meetingPlacesRepository,
            MeetingSchedulesRepository meetingSchedulesRepository
    ) {
        this.userRepository = userRepository;
        this.meetingsRepository = meetingsRepository;
        this.meetingMembersRepository = meetingMembersRepository;
        this.regionVotesRepository = regionVotesRepository;
        this.candidateRegionsRepository = candidateRegionsRepository;
        this.meetingAvailabilityRepository = meetingAvailabilityRepository;
        this.meetingDateVoteRepository = meetingDateVoteRepository;
        this.meetingDateCandidateRepository = meetingDateCandidateRepository;
        this.commentsRepository = commentsRepository;
        this.meetingPlacesRepository = meetingPlacesRepository;
        this.meetingSchedulesRepository = meetingSchedulesRepository;;
    }


    @Transactional
    public Meetings createMeeting(Long userId, MeetingCreateRequest request) {

        // 1. 생성자 확인
        Users user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 사용자입니다."));

        // 2. 일정 이름 검증
        String title = request.getTitle();

        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("일정 이름을 입력해 주세요.");
        }

        title = title.trim();

        if (title.length() > 30) {
            throw new IllegalArgumentException("일정 이름은 30자 이하로 입력해 주세요.");
        }

        // 3. 일정 생성 및 DB 저장
        Meetings meeting = Meetings.builder()
                .title(title)
                .createdBy(user)
                .build();

        Meetings savedMeeting = meetingsRepository.save(meeting);

        // 4. 생성자를 모임장으로 등록
        MeetingMembers meetingMember = MeetingMembers.builder()
                .meeting(savedMeeting)
                .isOwner(true)
                .user(user)
                .build();

        meetingMembersRepository.save(meetingMember);

        return savedMeeting;
    }

    // 모임 삭제 (모임장 전용)
    @Transactional
    public void deleteMeeting(Long meetingId, Long userId) {

        // 1. 모임 존재 여부 확인
        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 모임입니다."));

        // 2. 삭제 요청자가 모임장인지 확인
        MeetingMembers member = meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        if (!Boolean.TRUE.equals(member.getIsOwner())) {
            throw new IllegalArgumentException(
                    "모임장만 모임을 삭제할 수 있습니다."
            );
        }

        // 3. 확정 지역 연결 해제
        meeting.clearConfirmedRegion();

        // DB에 연결 해제 내용을 먼저 반영
        meetingsRepository.flush();

        // 4. 댓글 삭제
        commentsRepository.deleteAllByMeeting_Id(meetingId);

        // 5. 지역 투표 삭제
        regionVotesRepository.deleteAllByMeeting_Id(meetingId);

        // 6. 날짜 후보 투표 삭제
        meetingDateVoteRepository.deleteAllByMeetingId(meetingId);

        // 7. 참여자 가능 시간 삭제
        meetingAvailabilityRepository.deleteAllByMeetingId(meetingId);

        // 8. 모임 장소 삭제
        meetingPlacesRepository.deleteAllByMeeting_Id(meetingId);

        // 9. 모임 일정 삭제
        meetingSchedulesRepository.deleteAllByMeeting_Id(meetingId);

        // 10. 날짜 후보 삭제
        meetingDateCandidateRepository.deleteAllByMeetingId(meetingId);

        // 11. 참여자 삭제
        meetingMembersRepository.deleteAllByMeeting_Id(meetingId);

        // 12. 후보 지역 삭제
        candidateRegionsRepository.deleteAllByMeeting_Id(meetingId);

        // 13. 모임 본체 삭제
        meetingsRepository.delete(meeting);
    }

    // 일정 수정
    @Transactional
    public Meetings updateMeeting(
            Long meetingId,
            Long userId,
            MeetingUpdateRequest request
    ) {
        // 1. 요청값 검증
        if (request == null || request.getTitle() == null
                || request.getTitle().isBlank()) {
            throw new IllegalArgumentException("일정 이름을 입력해 주세요.");
        }

        String title = request.getTitle().trim();

        if (title.length() > 30) {
            throw new IllegalArgumentException("일정 이름은 30자 이하로 입력해 주세요.");
        }

        // 2. 일정 존재 여부 확인
        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 일정입니다."));

        // 3. 수정 요청자가 해당 일정의 모임장인지 확인
        MeetingMembers member = meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        if (!Boolean.TRUE.equals(member.getIsOwner())) {
            throw new IllegalArgumentException("모임장만 일정을 수정할 수 있습니다.");
        }

        // 4. 일정 제목 변경
        meeting.updateTitle(title);

        return meeting;
    }

    // 참여자 출발지 저장 및 수정
    @Transactional
    public void updateDeparture(
            Long meetingId,
            Long userId,
            Long guestMemberId,
            DepartureRequest request
    ) {
        // 1. 출발지 요청값 검증
        if (request == null) {
            throw new IllegalArgumentException("출발지 정보가 없습니다.");
        }

        if (request.getDepartureName() == null
                || request.getDepartureName().isBlank()) {
            throw new IllegalArgumentException("출발지를 입력해 주세요.");
        }

        if (request.getLatitude() == null || request.getLongitude() == null) {
            throw new IllegalArgumentException("출발지 좌표가 없습니다.");
        }

        if (request.getLatitude() < -90 || request.getLatitude() > 90) {
            throw new IllegalArgumentException("올바르지 않은 위도입니다.");
        }

        if (request.getLongitude() < -180 || request.getLongitude() > 180) {
            throw new IllegalArgumentException("올바르지 않은 경도입니다.");
        }

        // 2. 참여자 확인
        MeetingMembers member;

        if (userId != null && guestMemberId == null) {
            // 로그인 참여자
            member = meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(meetingId, userId)
                    .orElseThrow(() ->
                            new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        } else if (userId == null && guestMemberId != null) {
            // 비회원 참여자: 필터에서 토큰 검증을 마친 참여자 ID 사용
            member = meetingMembersRepository
                    .findByIdAndMeeting_Id(guestMemberId, meetingId)
                    .orElseThrow(() ->
                            new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        } else {
            throw new IllegalArgumentException("참여자 인증 정보가 올바르지 않습니다.");
        }

        // 3. 출발지 정보 업데이트
        member.updateDeparture(
                request.getDepartureName().trim(),
                request.getLatitude(),
                request.getLongitude()
        );
    }

    // 참여자 이동 선호도 저장 및 수정
    @Transactional
    public void updatePreferences(
            Long meetingId,
            Long userId,
            Long guestMemberId,
            PreferenceRequest request
    ) {
        // 1. 선호도 요청값 검증
        if (request == null) {
            throw new IllegalArgumentException("선호도 정보가 없습니다.");
        }

        if (request.getTimeWeight() == null
                || request.getTransferWeight() == null
                || request.getCostWeight() == null) {
            throw new IllegalArgumentException("모든 선호도를 입력해 주세요.");
        }

        if (request.getTimeWeight().signum() < 0
                || request.getTransferWeight().signum() < 0
                || request.getCostWeight().signum() < 0) {
            throw new IllegalArgumentException("선호도는 음수일 수 없습니다.");
        }

        if (request.getTimeWeight().signum() == 0
                && request.getTransferWeight().signum() == 0
                && request.getCostWeight().signum() == 0) {
            throw new IllegalArgumentException("최소 하나의 선호도는 0보다 커야 합니다.");
        }

        // 2. 참여자 확인
        MeetingMembers member;

        if (userId != null && guestMemberId == null) {
            // 로그인 참여자
            member = meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(meetingId, userId)
                    .orElseThrow(() ->
                            new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        } else if (userId == null && guestMemberId != null) {
            // 비회원 참여자
            member = meetingMembersRepository
                    .findByIdAndMeeting_Id(guestMemberId, meetingId)
                    .orElseThrow(() ->
                            new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        } else {
            throw new IllegalArgumentException("참여자 인증 정보가 올바르지 않습니다.");
        }

        // 3. 선호도 저장 및 수정
        member.updatePreferences(
                request.getTimeWeight(),
                request.getTransferWeight(),
                request.getCostWeight()
        );
    }


    // 모임 초대 코드 발급 (모임 참여 회원 공통)
    @Transactional
    public String generateInviteCode(Long meetingId, Long userId) {

        // 1. 모임 존재 여부 확인
        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 일정입니다."));

        // 2. 요청자가 해당 모임의 회원 참여자인지 확인
        meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        // 3. 이미 초대 코드가 있다면 기존 코드 반환
        if (meeting.getInviteCode() != null
                && !meeting.getInviteCode().isBlank()) {
            return meeting.getInviteCode();
        }

        // 4. 초대 코드가 없는 경우에만 새 코드 생성
        String inviteCode;

        do {
            inviteCode = InviteCodeUtil.generateCode();
        } while (meetingsRepository.existsByInviteCode(inviteCode));

        // 5. 초대 코드 저장
        meeting.updateInviteCode(inviteCode);

        return inviteCode;
    }

    @Transactional
    public void saveAvailability(
            Long meetingId,
            Long userId,
            Long guestMemberId,
            AvailabilityRequest request
    ) {
        // 1. 참여자 확인
        MeetingMembers member;

        if (userId != null) {
            member = meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(meetingId, userId)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "모임 참여자를 찾을 수 없습니다."));
        } else {
            member = meetingMembersRepository
                    .findByIdAndMeeting_Id(guestMemberId, meetingId)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "모임 참여자를 찾을 수 없습니다."));
        }

        // 2. 요청 데이터 확인
        if (request == null || request.getAvailabilities() == null) {
            throw new IllegalArgumentException("가능한 일정을 입력해 주세요.");
        }

        // 3. 기존 일정 삭제 (다시 제출하면 덮어쓰기)
        meetingAvailabilityRepository
                .deleteAllByMeetingMember_Id(member.getId());

        // 4. 새 일정 목록 생성
        List<MeetingAvailability> newAvailabilities = new ArrayList<>();

        for (AvailabilityDateRequest dateRequest
                : request.getAvailabilities()) {

            if (dateRequest.getDate() == null) {
                throw new IllegalArgumentException("날짜를 입력해 주세요.");
            }

            if (dateRequest.getTimeRanges() == null
                    || dateRequest.getTimeRanges().isEmpty()) {
                throw new IllegalArgumentException(
                        "날짜별 가능한 시간대를 입력해 주세요.");
            }

            for (AvailabilityTimeRangeRequest timeRange
                    : dateRequest.getTimeRanges()) {

                Integer startMinute = timeRange.getStartMinute();
                Integer endMinute = timeRange.getEndMinute();

                // 5. 시간 범위 검증
                if (startMinute == null || endMinute == null
                        || startMinute < 0
                        || startMinute >= 1440
                        || endMinute <= 0
                        || endMinute > 1440
                        || startMinute >= endMinute) {
                    throw new IllegalArgumentException(
                            "올바른 시간 범위를 입력해 주세요.");
                }

                // 6. Entity 생성
                MeetingAvailability availability =
                        MeetingAvailability.builder()
                                .meetingMember(member)
                                .date(dateRequest.getDate())
                                .startMinute(startMinute)
                                .endMinute(endMinute)
                                .build();

                newAvailabilities.add(availability);
            }
        }

        // 7. 새 일정 저장
        meetingAvailabilityRepository.saveAll(newAvailabilities);

    }

    @Transactional
    public MeetingJoinResponse joinMeeting(
            MeetingJoinRequest request,
            AuthPrincipal principal
    ) {
        // 1. 초대 코드로 모임 조회
        Meetings meeting = meetingsRepository.findByInviteCode(request.getInviteCode())
                .orElseThrow(() -> new IllegalArgumentException("유효하지 않은 초대 코드입니다."));

        // 2. 로그인 사용자 참여 처리
        if (principal != null && principal.isUser()) {
            Users user = userRepository.findById(principal.id())
                    .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

            // 이미 참여한 모임이면 기존 멤버 반환
            MeetingMembers existingMember =
                    meetingMembersRepository.findByMeeting_IdAndUser_Id(
                            meeting.getId(), user.getId()
                    ).orElse(null);

            if (existingMember != null) {
                return new MeetingJoinResponse(
                        meeting.getId(),
                        existingMember.getId(),
                        false,
                        existingMember.getParticipantName(),
                        null
                );
            }

            // 신규 회원 참여
            MeetingMembers member = MeetingMembers.builder()
                    .meeting(meeting)
                    .user(user)
                    .isOwner(false)
                    .build();
            meetingMembersRepository.save(member);

            return new MeetingJoinResponse(
                    meeting.getId(),
                    member.getId(),
                    false,
                    member.getParticipantName(),
                    null
            );
        }

        // 3. 비회원 참여 처리
        String rawToken = ParticipantTokenUtil.generateToken();
        String hashedToken = ParticipantTokenUtil.hashToken(rawToken);

        long guestCount = meetingMembersRepository.countByMeeting_IdAndUserIsNull(
                meeting.getId()
        );

        MeetingMembers guest = MeetingMembers.builder()
                .meeting(meeting)
                .user(null)
                .isOwner(false)
                .participantName("익명" + (guestCount + 1))
                .participantToken(hashedToken)
                .build();

        meetingMembersRepository.save(guest);

        return new MeetingJoinResponse(
                meeting.getId(),
                guest.getId(),
                true,
                guest.getParticipantName(),
                rawToken
        );
    }

    // 로그인 사용자가 참여한 모임의 일정 조회 (프론트 연동용)
    @Transactional(readOnly = true)
    public AvailabilityResponse getAvailability(Long meetingId, Long userId) {

        // 1. 현재 로그인 사용자의 모임 참여 정보 조회
        MeetingMembers currentMember =
                meetingMembersRepository
                        .findByMeeting_IdAndUser_Id(meetingId, userId)
                        .orElseThrow(() ->
                                new IllegalArgumentException("모임 참여자가 아닙니다."));

        // 2. 해당 모임의 전체 참여자 조회
        List<MeetingMembers> members =
                meetingMembersRepository.findAllByMeeting_Id(meetingId);

        // 3. 참여자 ID 목록
        List<Long> memberIds = members.stream()
                .map(MeetingMembers::getId)
                .toList();

        // 4. 전체 참여자의 가능 시간 조회
        List<MeetingAvailability> availabilities =
                memberIds.isEmpty()
                        ? List.of()
                        : meetingAvailabilityRepository
                          .findAllByMeetingMember_IdInOrderByDateAscStartMinuteAsc(memberIds);

        // 5. 참여자별 가능 시간 그룹화
        Map<Long, List<MeetingAvailability>> availabilityMap =
                availabilities.stream()
                        .collect(Collectors.groupingBy(
                                a -> a.getMeetingMember().getId()
                        ));

        // 6. 참여자 응답 생성 (회원/게스트 모두 안전하게 처리)
        List<AvailabilityResponse.ParticipantResponse> participants =
                members.stream()
                        .map(member -> {
                            Long memberId = member.getId();
                            boolean isMe = member.getUser() != null
                                    && member.getUser().getId().equals(userId);

                            List<AvailabilityResponse.DateAvailabilityResponse> dateResponses =
                                    convertAvailabilities(
                                            availabilityMap.getOrDefault(memberId, List.of())
                                    );

                            boolean isOwner = Boolean.TRUE.equals(member.getIsOwner());
                            String displayName = member.getParticipantName();

                            if (isOwner && member.getUser() != null) {
                                String accountName = member.getUser().getName();
                                if (accountName != null && !accountName.isBlank()) {
                                    displayName = accountName.trim();
                                }
                            }

                            return new AvailabilityResponse.ParticipantResponse(
                                    memberId,
                                    displayName,
                                    isMe,
                                    isOwner,
                                    dateResponses
                            );
                        })
                        .toList();

        // 7. 현재 로그인 사용자의 일정
        List<AvailabilityResponse.DateAvailabilityResponse> myAvailabilities =
                convertAvailabilities(
                        availabilityMap.getOrDefault(currentMember.getId(), List.of())
                );

        // 8. 모임장 여부
        boolean currentUserIsOwner = Boolean.TRUE.equals(currentMember.getIsOwner());

        // 9. 응답
        return new AvailabilityResponse(
                participants,
                myAvailabilities,
                currentUserIsOwner
        );
    }

    /**
     * MeetingAvailability 목록을 날짜별로 그룹화하고 날짜/시간 순으로 정렬한다.
     */
    private List<AvailabilityResponse.DateAvailabilityResponse> convertAvailabilities(
            List<MeetingAvailability> availabilities) {

        Map<LocalDate, List<MeetingAvailability>> grouped =
                availabilities.stream()
                        .collect(Collectors.groupingBy(MeetingAvailability::getDate));

        return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> {
                    List<AvailabilityResponse.TimeRangeResponse> ranges =
                            entry.getValue().stream()
                                    .sorted(Comparator.comparing(
                                            MeetingAvailability::getStartMinute
                                    ))
                                    .map(a -> new AvailabilityResponse.TimeRangeResponse(
                                            a.getStartMinute(),
                                            a.getEndMinute()
                                    ))
                                    .toList();

                    return new AvailabilityResponse.DateAvailabilityResponse(
                            entry.getKey(),
                            ranges
                    );
                })
                .toList();
    }

    // 모임 참여자별 가능한 일정 조회 (회원/비회원 전체)
    @Transactional(readOnly = true)
    public List<MeetingAvailabilityResponse> getAvailability(Long meetingId) {

        // 1. 모임 존재 여부 확인
        if (!meetingsRepository.existsById(meetingId)) {
            throw new IllegalArgumentException("존재하지 않는 모임입니다.");
        }

        // 2. 해당 모임의 전체 참여자 조회
        List<MeetingMembers> members =
                meetingMembersRepository.findAllByMeeting_Id(meetingId);

        // 3. 해당 모임의 전체 가능 시간 조회
        List<MeetingAvailability> availabilities =
                meetingAvailabilityRepository
                        .findAllByMeetingMember_Meeting_Id(meetingId);

        // 4. 참여자별 가능 시간 그룹화
        Map<Long, List<MeetingAvailability>> availabilityMap =
                availabilities.stream()
                        .collect(Collectors.groupingBy(
                                availability ->
                                        availability.getMeetingMember().getId()
                        ));

        // 5. 참여자별 응답 생성
        return members.stream()
                .map(member -> {

                    // 6. 해당 참여자의 가능 시간 조회
                    List<MeetingAvailability> memberAvailabilities =
                            availabilityMap.getOrDefault(
                                    member.getId(),
                                    List.of()
                            );

                    // 7. 날짜별 그룹화
                    Map<LocalDate, List<MeetingAvailability>> dateMap =
                            memberAvailabilities.stream()
                                    .collect(Collectors.groupingBy(
                                            MeetingAvailability::getDate
                                    ));

                    // 8. 날짜별 시간 범위 응답 생성
                    List<MeetingAvailabilityResponse.DateAvailabilityResponse> dates =
                            dateMap.entrySet().stream()
                                    .sorted(Map.Entry.comparingByKey())
                                    .map(entry -> {

                                        List<MeetingAvailabilityResponse.TimeRangeResponse> timeRanges =
                                                entry.getValue().stream()
                                                        .sorted(Comparator.comparing(
                                                                MeetingAvailability::getStartMinute
                                                        ))
                                                        .map(availability ->
                                                                new MeetingAvailabilityResponse.TimeRangeResponse(
                                                                        availability.getStartMinute(),
                                                                        availability.getEndMinute()
                                                                )
                                                        )
                                                        .toList();

                                        return new MeetingAvailabilityResponse.DateAvailabilityResponse(
                                                entry.getKey(),
                                                timeRanges
                                        );
                                    })
                                    .toList();

                    // 9. 참여자 응답 생성
                    return new MeetingAvailabilityResponse(
                            member.getId(),
                            member.getParticipantName(),
                            dates
                    );
                })
                .toList();
    }

    //모임 나가기
    @Transactional
    public void leaveMeeting(Long meetingId, Long meetingMemberId) {

        // 1. 해당 모임의 참여자인지 확인
        MeetingMembers member = meetingMembersRepository
                .findByIdAndMeeting_Id(meetingMemberId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "모임 참여자를 찾을 수 없습니다."));

        // 2. 모임장은 일반 나가기 불가
        if (Boolean.TRUE.equals(member.getIsOwner())) {
            throw new IllegalArgumentException(
                    "모임장은 나갈 수 없습니다. 모임 삭제를 이용해 주세요."
            );
        }

        // 3. 참여자의 가능 시간 삭제
        meetingAvailabilityRepository
                .deleteAllByMeetingMember_Id(member.getId());

        // 4. 참여자의 날짜 투표 삭제
        meetingDateVoteRepository
                .deleteAllByMeetingMember_Id(member.getId());

        if (member.getUser() != null) {
            regionVotesRepository.deleteByMeeting_IdAndUser_Id(
                    meetingId,
                    member.getUser().getId()
            );
        }

        // 5. 참여자 삭제
        meetingMembersRepository.delete(member);
    }

    @Transactional(readOnly = true)
    public CommonAvailabilityResponse getCommonAvailability(Long meetingId) {

        // 1. 모임 존재 여부 확인
        if (!meetingsRepository.existsById(meetingId)) {
            throw new IllegalArgumentException("존재하지 않는 모임입니다.");
        }

        // 2. 모임 참여자 전체 조회
        List<MeetingMembers> members =
                meetingMembersRepository.findAllByMeeting_Id(meetingId);

        // 참여자가 없으면 공통 일정 없음
        if (members.isEmpty()) {
            return new CommonAvailabilityResponse(meetingId, List.of());
        }

        // 3. 해당 모임의 전체 가능 일정 조회
        List<MeetingAvailability> availabilities =
                meetingAvailabilityRepository
                        .findAllByMeetingMember_Meeting_Id(meetingId);

        // 가능 일정이 아예 없으면 공통 일정 없음
        if (availabilities.isEmpty()) {
            return new CommonAvailabilityResponse(meetingId, List.of());
        }

        // 4. 참여자별, 날짜별 가능 일정 그룹화
        Map<Long, Map<LocalDate, List<MeetingAvailability>>> availabilityMap =
                availabilities.stream()
                        .collect(Collectors.groupingBy(
                                a -> a.getMeetingMember().getId(),
                                Collectors.groupingBy(MeetingAvailability::getDate)
                        ));

        // 5. 가능 일정이 등록된 날짜 목록
        List<LocalDate> dates = availabilities.stream()
                .map(MeetingAvailability::getDate)
                .distinct()
                .sorted()
                .toList();

        List<CommonAvailabilityResponse.DateAvailabilityResponse> commonDates =
                new ArrayList<>();

        // 6. 날짜별 공통 시간 계산
        for (LocalDate date : dates) {

            List<CommonAvailabilityResponse.TimeRangeResponse> commonRanges = null;

            // 참여자 한 명씩 공통 시간 계산
            for (MeetingMembers member : members) {

                List<MeetingAvailability> memberRanges =
                        availabilityMap
                                .getOrDefault(member.getId(), Map.of())
                                .getOrDefault(date, List.of());

                // 해당 날짜에 가능한 시간이 없는 참여자
                // -> 해당 날짜는 공통 시간이 없음
                if (memberRanges.isEmpty()) {
                    commonRanges = new ArrayList<>();
                    break;
                }

                // 현재 참여자의 시간을 DTO로 변환 후 정렬
                List<CommonAvailabilityResponse.TimeRangeResponse> ranges =
                        memberRanges.stream()
                                .map(a -> new CommonAvailabilityResponse.TimeRangeResponse(
                                        a.getStartMinute(),
                                        a.getEndMinute()
                                ))
                                .sorted(Comparator.comparing(
                                        CommonAvailabilityResponse.TimeRangeResponse
                                                ::getStartMinute
                                ))
                                .toList();

                // 첫 번째 참여자의 일정으로 공통 시간 초기화
                if (commonRanges == null) {
                    commonRanges = new ArrayList<>(ranges);
                    continue;
                }

                // 기존 공통 시간과 현재 참여자 시간의 교집합 계산
                List<CommonAvailabilityResponse.TimeRangeResponse> intersections =
                        new ArrayList<>();

                for (CommonAvailabilityResponse.TimeRangeResponse common : commonRanges) {
                    for (CommonAvailabilityResponse.TimeRangeResponse range : ranges) {

                        int start = Math.max(
                                common.getStartMinute(),
                                range.getStartMinute()
                        );

                        int end = Math.min(
                                common.getEndMinute(),
                                range.getEndMinute()
                        );

                        // 겹치는 시간 구간만 추가
                        if (start < end) {
                            intersections.add(
                                    new CommonAvailabilityResponse.TimeRangeResponse(
                                            start,
                                            end
                                    )
                            );
                        }
                    }
                }

                // 다음 참여자와 비교할 공통 시간 갱신
                commonRanges = intersections;

                // 공통 시간이 더 이상 없으면 계산 중단
                if (commonRanges.isEmpty()) {
                    break;
                }
            }

            // 7. 공통 시간이 있는 날짜만 응답에 추가
            if (commonRanges != null && !commonRanges.isEmpty()) {

                // 시작 시간 기준 정렬
                commonRanges.sort(
                        Comparator.comparing(
                                CommonAvailabilityResponse.TimeRangeResponse
                                        ::getStartMinute
                        )
                );

                commonDates.add(
                        new CommonAvailabilityResponse.DateAvailabilityResponse(
                                date,
                                commonRanges
                        )
                );
            }
        }

        // 8. 공통 일정 반환
        return new CommonAvailabilityResponse(meetingId, commonDates);
    }
}
