package com.example.gather.repository;

import com.example.gather.entity.CandidateRegions;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CandidateRegionsRepository extends JpaRepository<CandidateRegions, Long> {

    List<CandidateRegions> findAllByMeeting_Id(Long meetingId);

    Optional<CandidateRegions> findByIdAndMeeting_Id(Long regionId, Long meetingId);
}
