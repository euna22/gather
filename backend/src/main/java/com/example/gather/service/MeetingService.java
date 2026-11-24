package com.example.gather.service;

import com.example.gather.dto.MeetingCreateRequest;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.gather.dto.DepartureRequest;
import com.example.gather.dto.PreferenceRequest;
import com.example.gather.dto.MeetingUpdateRequest;
import com.example.gather.repository.RegionVotesRepository;
import com.example.gather.repository.CandidateRegionsRepository;

@Service
public class MeetingService {

    private final UserRepository userRepository;
    private final MeetingsRepository meetingsRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final RegionVotesRepository regionVotesRepository;
    private final CandidateRegionsRepository candidateRegionsRepository;

    public MeetingService(
            UserRepository userRepository,
            MeetingsRepository meetingsRepository,
            MeetingMembersRepository meetingMembersRepository,
            RegionVotesRepository regionVotesRepository,
            CandidateRegionsRepository candidateRegionsRepository
    ) {
        this.userRepository = userRepository;
        this.meetingsRepository = meetingsRepository;
        this.meetingMembersRepository = meetingMembersRepository;
        this.regionVotesRepository = regionVotesRepository;
        this.candidateRegionsRepository = candidateRegionsRepository;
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
}
