package com.example.gather.repository;

import com.example.gather.entity.MeetingDateCandidate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MeetingDateCandidateRepository
        extends JpaRepository<MeetingDateCandidate, Long> {

    // 특정 모임의 날짜 후보 전체 조회
    List<MeetingDateCandidate> findAllByMeeting_IdOrderByCandidateDatetimeAsc(
            Long meetingId
    );

    // 동일한 날짜 후보가 이미 존재하는지 확인
    boolean existsByMeeting_IdAndCandidateDatetime(
            Long meetingId,
            java.time.LocalDateTime candidateDatetime
    );
}
