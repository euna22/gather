package com.example.gather.service;

import com.example.gather.dto.ConfirmScheduleRequest;
import com.example.gather.dto.ConfirmScheduleResponse;
import com.example.gather.entity.MeetingSchedules;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingSchedulesRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class MeetingSchedulesService {

    private final MeetingsRepository meetingsRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final MeetingSchedulesRepository meetingSchedulesRepository;
    private final UserRepository userRepository;

    @Transactional
    public ConfirmScheduleResponse confirmSchedule(
            Long meetingId, Long userId, ConfirmScheduleRequest request) {

        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 모임입니다."));

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        var member = meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        if(!member.getIsOwner()) {
            throw new IllegalArgumentException("모임 주최자만 일정을 확정할 수 있습니다.");
        }

        if(request == null) {
            throw new IllegalArgumentException("확정 일정 정보가 없습니다.");
        }

        if(request.getDate() == null) {
            throw new IllegalArgumentException("날짜를 선택해주세요.");
        }

        if(request.getStartMinute() == null || request.getEndMinute() == null) {
            throw new IllegalArgumentException("시작 및 종료 시간을 입력해주세요.");
        }

        if(request.getDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("지난 날짜는 확정할 수 없습니다.");
        }

        // 하루 범위 검증
        if(request.getStartMinute() < 0 || request.getEndMinute() > 1440) {
            throw new IllegalArgumentException("잘못된 시간입니다.");
        }

        if(request.getStartMinute() >= request.getEndMinute()) {
            throw new IllegalArgumentException("종료 시간은 시작 시간보다 늦어야 합니다.");
        }

        MeetingSchedules confirmedSchedule = meetingSchedulesRepository
                        .findByMeeting_Id(meetingId)
                        .orElse(null);

        if(confirmedSchedule == null) {
            confirmedSchedule = MeetingSchedules.builder()
                    .user(user)
                    .meeting(meeting)
                    .date(request.getDate())
                    .startTime(request.getStartMinute())
                    .endTime(request.getEndMinute())
                    .build();
        } else {
            confirmedSchedule.updateSchedule(
                    request.getDate(),
                    request.getStartMinute(),
                    request.getEndMinute()
            );
        }

        MeetingSchedules saved = meetingSchedulesRepository.save(confirmedSchedule);

        return ConfirmScheduleResponse.from(saved);
    }

    @Transactional
    public ConfirmScheduleResponse getConfirmedSchedule(Long meetingId) {

        MeetingSchedules schedule = meetingSchedulesRepository
                .findByMeeting_Id(meetingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "확정된 일정이 없습니다."));

        return ConfirmScheduleResponse.from(schedule);
    }

    @Transactional
    public void cancelConfirmSchedule(Long meetingId, Long userId) {

        var member = meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        if(!member.getIsOwner()) {
            throw new IllegalArgumentException("모임 주최자만 확정된 일정을 취소할 수 있습니다.");
        }

        meetingSchedulesRepository.deleteByMeeting_Id(meetingId);
    }
}
