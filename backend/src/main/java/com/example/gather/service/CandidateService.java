package com.example.gather.service;

import com.example.gather.dto.CandidateCreateRequest;
import com.example.gather.dto.CandidateResponse;
import com.example.gather.dto.CandidateUpdateRequest;
import com.example.gather.entity.CandidateRegions;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.VoteStatus;
import com.example.gather.repository.CandidateRegionsRepository;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private final CandidateRegionsRepository candidateRegionsRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final MeetingsRepository meetingsRepository;

    public List<CandidateResponse> getCandidates(Long meetingId) {

        meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 모임입니다."));

        return candidateRegionsRepository.findAllByMeeting_Id(meetingId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public CandidateResponse createCandidate(Long meetingId, Long userId, CandidateCreateRequest request) {

        Meetings meeting = getMeeting(meetingId);

        validateCandidateEditable(meeting);

        CandidateRegions candidate = CandidateRegions.builder()
                .meeting(meeting)
                .regionName(request.getRegionName())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .isRecommendation(false)
                .build();

        CandidateRegions saved = candidateRegionsRepository.save(candidate);

        return toResponse(saved);
    }

    @Transactional
    public CandidateResponse updateCandidate(Long meetingId, Long regionId, Long userId, CandidateUpdateRequest request) {

        Meetings meeting = getMeeting(meetingId);

        validateCandidateEditable(meeting);

        CandidateRegions candidate = candidateRegionsRepository
                .findByIdAndMeeting_Id(regionId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException("해당 모임에 존재하지 않는 후보 지역입니다."));

        candidate.updateRegion(
                request.getRegionName(),
                request.getLatitude(),
                request.getLongitude(),
                request.getIsRecommendation()
        );

        return toResponse(candidate);
    }

    @Transactional
    public void deleteCandidate(Long meetingId, Long regionId, Long userId) {

        Meetings meeting = getMeeting(meetingId);

        validateCandidateEditable(meeting);

        CandidateRegions candidate = candidateRegionsRepository
                .findByIdAndMeeting_Id(regionId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException("해당 모임에 존재하지 않는 후보 지역입니다."));

        candidateRegionsRepository.delete(candidate);
    }

    private Meetings getMeeting(Long meetingId) {
        return meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("모임을 찾을 수 없습니다."));
    }

    private void validateCandidateEditable(Meetings meeting) {
        if(meeting.getVoteStatus() != VoteStatus.NOT_STARTED) {
            throw new IllegalArgumentException("투표가 시작되었거나 완료된 모임은 후보 지역을 변경할 수 없습니다.");
        }
    }

    private CandidateResponse toResponse(CandidateRegions candidate) {
        return new CandidateResponse(
                candidate.getId(),
                candidate.getMeeting().getId(),
                candidate.getRegionName(),
                candidate.getLatitude(),
                candidate.getLongitude()
        );
    }
}
