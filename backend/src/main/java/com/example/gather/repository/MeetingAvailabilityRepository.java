package com.example.gather.repository;

import com.example.gather.entity.MeetingAvailability;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface MeetingAvailabilityRepository
        extends JpaRepository<MeetingAvailability, Long> {

    // 참여자의 전체 가능 시간 조회
    List<MeetingAvailability> findAllByMeetingMember_Id(Long meetingMemberId);

    // 참여자의 특정 날짜 가능 시간 조회
    List<MeetingAvailability> findAllByMeetingMember_IdAndDate(
            Long meetingMemberId,
            LocalDate date
    );

    // 모임 전체 참여자의 가능 시간 조회
    List<MeetingAvailability> findAllByMeetingMember_Meeting_Id(Long meetingId);

    // 참여자의 특정 날짜 가능 시간 삭제
    void deleteAllByMeetingMember_IdAndDate(
            Long meetingMemberId,
            LocalDate date
    );

    // 모임의 전체 가능 시간 삭제
    void deleteAllByMeetingMember_Meeting_Id(Long meetingId);

    // 참여자의 전체 가능 시간 삭제
    void deleteAllByMeetingMember_Id(Long meetingMemberId);

    List<MeetingAvailability> findAllByMeetingMember_IdInOrderByDateAscStartMinuteAsc(Collection<Long> memberIds);
}
