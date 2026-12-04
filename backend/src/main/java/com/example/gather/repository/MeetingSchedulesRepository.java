package com.example.gather.repository;

import com.example.gather.entity.MeetingSchedules;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MeetingSchedulesRepository extends JpaRepository<MeetingSchedules, Long> {

    Optional<MeetingSchedules> findByMeeting_Id(Long meetingId);

    boolean existsByMeeting_Id(Long meetingId);

    void deleteByMeeting_Id(Long meetingId);

    // 특정 모임의 일정 전체 삭제
    void deleteAllByMeeting_Id(Long meetingId);
}
