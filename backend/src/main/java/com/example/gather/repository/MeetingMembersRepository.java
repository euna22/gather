package com.example.gather.repository;

import com.example.gather.entity.MeetingMembers;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.List;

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

    // 로그인 사용자가 참여 중인 전체 모임 조회 (모임장 포함)
    @EntityGraph(attributePaths = "meeting")
    List<MeetingMembers> findAllByUser_Id(Long userId);

    // 특정 모임의 전체 참여자 조회
    @EntityGraph(attributePaths = "user")
    List<MeetingMembers> findAllByMeeting_Id(Long meetingId);

    // 로그인 사용자가 모임장인 모임 목록 조회
    @EntityGraph(attributePaths = "meeting")
    List<MeetingMembers> findAllByUser_IdAndIsOwnerTrue(Long userId);

    // 모임 삭제 시 해당 모임의 참여자 삭제
    void deleteAllByMeeting_Id(Long meetingId);

    //사용자가 참여 중인 모임 목록 조회
    List<MeetingMembers> findMeeting_IdByUser_Id(Long userId);
}