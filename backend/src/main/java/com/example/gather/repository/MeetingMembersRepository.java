package com.example.gather.repository;

import com.example.gather.entity.MeetingMembers;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MeetingMembersRepository extends JpaRepository<MeetingMembers, Long> {

    long countByMeeting_IdAndUserIsNull(Long meetingId);

    public static String generateParticipantName(long number) {
        return "익명" + number;
    }

    @EntityGraph(attributePaths = "meeting")
    Optional<MeetingMembers> findByParticipantToken(String participantToken);

    @EntityGraph(attributePaths = "meeting")
    Optional<MeetingMembers> findByMeeting_IdAndParticipantToken(
            Long meetingId,
            String participantToken
    );

    Optional<MeetingMembers> findByMeeting_IdAndUser_Id(Long meetingId, Long userId);

    Optional<MeetingMembers> findByIdAndMeeting_Id(Long id, Long meetingId);

    boolean existsByMeeting_idAndUser_id(Long meetingId, Long userId);

    // 모임 삭제 시 해당 모임의 참여자 삭제
    void deleteAllByMeeting_Id(Long meetingId);
}