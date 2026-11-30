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
import java.util.ArrayList;
import java.util.List;
import java.util.*;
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

    public MeetingService(
            UserRepository userRepository,
            MeetingsRepository meetingsRepository,
            MeetingMembersRepository meetingMembersRepository,
            RegionVotesRepository regionVotesRepository,
            CandidateRegionsRepository candidateRegionsRepository,
            MeetingAvailabilityRepository meetingAvailabilityRepository,
            MeetingDateVoteRepository meetingDateVoteRepository
    ) {
        this.userRepository = userRepository;
        this.meetingsRepository = meetingsRepository;
        this.meetingMembersRepository = meetingMembersRepository;
        this.regionVotesRepository = regionVotesRepository;
        this.candidateRegionsRepository = candidateRegionsRepository;
        this.meetingAvailabilityRepository = meetingAvailabilityRepository;
        this.meetingDateVoteRepository = meetingDateVoteRepository;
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
                        new IllegalArgumentException("존재하지 않는 일정입니다."));

        // 2. 삭제 요청자가 해당 모임의 모임장인지 확인
        MeetingMembers member = meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        if (!Boolean.TRUE.equals(member.getIsOwner())) {
            throw new IllegalArgumentException("모임장만 일정을 삭제할 수 있습니다.");
        }

        // 3. 연관 데이터 삭제 (FK 충돌 방지를 위해 자식부터 삭제)
        regionVotesRepository.deleteAllByMeeting_Id(meetingId);

        candidateRegionsRepository.deleteAllByMeeting_Id(meetingId);

        meetingMembersRepository.deleteAllByMeeting_Id(meetingId);

        // 4. 모임 본체 삭제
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

    // 모임 초대 코드 발급 및 재발급 (모임장 전용)
    @Transactional
    public String generateInviteCode(Long meetingId, Long userId) {

        // 1. 모임 존재 여부 확인
        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 일정입니다."));

        // 2. 요청자가 모임장인지 확인
        MeetingMembers member = meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("해당 모임의 참여자가 아닙니다."));

        if (!Boolean.TRUE.equals(member.getIsOwner())) {
            throw new IllegalArgumentException("모임장만 초대 코드를 발급할 수 있습니다.");
        }

        // 3. 중복되지 않는 초대 코드 생성
        String inviteCode;

        do {
            inviteCode = InviteCodeUtil.generateCode();
        } while (meetingsRepository.existsByInviteCode(inviteCode));

        // 4. 초대 코드 저장 (기존 코드가 있으면 재발급)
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

    public AvailabilityResponse getAvailability(
            Long meetingId,
            Long userId
    ) {

        // 1. 현재 로그인 사용자의 모임 참여 정보 조회
        MeetingMembers currentMember =
                meetingMembersRepository
                        .findByMeeting_IdAndUser_Id(meetingId, userId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "모임 참여자가 아닙니다."
                                )
                        );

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
                        ? Collections.emptyList()
                        : meetingAvailabilityRepository
                        .findAllByMeetingMember_IdInOrderByDateAscStartMinuteAsc(
                                memberIds
                        );

        // 5. 참여자별 가능 시간 그룹화
        Map<Long, List<MeetingAvailability>> availabilityMap =
                availabilities.stream()
                        .collect(Collectors.groupingBy(
                                availability ->
                                        availability.getMeetingMember().getId()
                        ));

        // 6. 참여자 응답 생성
        List<AvailabilityResponse.ParticipantResponse> participants =
                members.stream()
                        .map(member -> {

                            Long memberId = member.getId();

                            boolean isMe =
                                    member.getUser().getId().equals(userId);

                            List<MeetingAvailability> memberAvailabilities =
                                    availabilityMap.getOrDefault(
                                            memberId,
                                            Collections.emptyList()
                                    );

                            List<AvailabilityResponse.DateAvailabilityResponse>
                                    dateResponses =
                                    convertAvailabilities(memberAvailabilities);

                            return new AvailabilityResponse.ParticipantResponse(
                                    memberId,
                                    member.getUser().getName(),
                                    isMe,
                                    member.getIsOwner(),
                                    dateResponses
                            );
                        })
                        .toList();

        // 7. 현재 로그인 사용자의 일정만 별도로 추출
        List<AvailabilityResponse.DateAvailabilityResponse>
                myAvailabilities =
                convertAvailabilities(
                        availabilityMap.getOrDefault(
                                currentMember.getId(),
                                Collections.emptyList()
                        )
                );

        // 8. 현재 로그인 사용자의 모임장 여부
        boolean currentUserIsOwner = currentMember.getIsOwner();

        // 9. 최종 응답
        return new AvailabilityResponse(
                participants,
                myAvailabilities,
                currentUserIsOwner
        );
    }

    /**
     * MeetingAvailability 목록을 날짜별로 그룹화
     */
    private List<AvailabilityResponse.DateAvailabilityResponse>
    convertAvailabilities(List<MeetingAvailability> availabilities) {

        Map<java.time.LocalDate, List<MeetingAvailability>> grouped =
                availabilities.stream()
                        .collect(Collectors.groupingBy(
                                MeetingAvailability::getDate,
                                TreeMap::new,
                                Collectors.toList()
                        ));

        return grouped.entrySet().stream()
                .map(entry -> {

                    List<AvailabilityResponse.TimeRangeResponse> ranges =
                            entry.getValue().stream()
                                    .map(availability ->
                                            new AvailabilityResponse.TimeRangeResponse(
                                                    availability.getStartMinute(),
                                                    availability.getEndMinute()
                                            )
                                    )
                                    .toList();

                    return new AvailabilityResponse.DateAvailabilityResponse(
                            entry.getKey(),
                            ranges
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

        // 5. 참여자 삭제
        meetingMembersRepository.delete(member);
    }
}
