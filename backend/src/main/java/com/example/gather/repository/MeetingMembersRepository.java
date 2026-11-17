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

    Optional<MeetingMembers> findByMeeting_IdAndUser_Id(Long meetingId, Long userId);

    boolean existsByMeeting_idAndUser_id(Long meetingId, Long userId);
}
