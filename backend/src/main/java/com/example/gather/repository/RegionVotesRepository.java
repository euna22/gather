package com.example.gather.repository;

import com.example.gather.entity.RegionVotes;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RegionVotesRepository extends JpaRepository<RegionVotes, Long> {

    Optional<RegionVotes> findByMeeting_IdAndUser_Id(Long meetingId, Long userId);

    List<RegionVotes> findAllByMeeting_Id(Long meetingId);

    Optional<RegionVotes> findByMeeting_Id(Long meetingId);

    long countByMeeting_Id(Long meetingId);

    long countByMeeting_IdAndRegion_Id(Long meetingId, Long regionId);

    // 모임 삭제 시 해당 모임의 투표 기록 삭제
    void deleteAllByMeeting_Id(Long meetingId);

    void deleteByMeeting_IdAndUser_Id(Long meetingId, Long userId);
}