package com.example.gather.repository;

import com.example.gather.entity.MeetingDateVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MeetingDateVoteRepository
        extends JpaRepository<MeetingDateVote, Long> {

    // 특정 참여자가 해당 후보에 이미 투표했는지 확인
    boolean existsByCandidate_IdAndMeetingMember_Id(
            Long candidateId,
            Long meetingMemberId
    );

    // 특정 참여자의 특정 후보 투표 조회
    Optional<MeetingDateVote> findByCandidate_IdAndMeetingMember_Id(
            Long candidateId,
            Long meetingMemberId
    );

    // 특정 후보의 투표 수 조회
    long countByCandidate_Id(Long candidateId);

    // 특정 후보의 투표 목록 조회
    List<MeetingDateVote> findAllByCandidate_Id(Long candidateId);

    // 투표 취소
    void deleteByCandidate_IdAndMeetingMember_Id(
            Long candidateId,
            Long meetingMemberId
    );

    // 특정 참여자의 모든 날짜 투표 삭제
    void deleteAllByMeetingMember_Id(Long meetingMemberId);

    @Modifying
    @Query("""
        DELETE FROM MeetingDateVote v
        WHERE v.candidate.meeting.id = :meetingId
    """)
    void deleteAllByMeetingId(@Param("meetingId") Long meetingId);
}