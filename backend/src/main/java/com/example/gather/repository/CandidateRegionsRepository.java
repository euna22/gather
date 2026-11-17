package com.example.gather.repository;

import com.example.gather.entity.CandidateRegions;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CandidateRegionsRepository extends JpaRepository<CandidateRegions, Long> {

    List<CandidateRegions> findAllByMeeting_Id(Long meetingId);
}
