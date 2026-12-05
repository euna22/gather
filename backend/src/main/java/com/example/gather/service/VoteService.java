package com.example.gather.service;

import com.example.gather.dto.*;
import com.example.gather.entity.*;
import com.example.gather.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class VoteService {

    private final MeetingsRepository meetingsRepository;
    private final UserRepository userRepository;
    private final CandidateRegionsRepository candidateRegionsRepository;
    private final RegionVotesRepository regionVotesRepository;
    private final MeetingMembersRepository meetingMembersRepository;

    @Transactional
    public void startVoting(Long meetingId, Long userId) {
        Meetings meeting = getMeeting(meetingId);

        List<CandidateRegions> regions =
                candidateRegionsRepository.findAllByMeeting_Id(meetingId);

        if (regions.isEmpty()) {
            throw new IllegalArgumentException("등록된 후보 지역이 없습니다.");
        }

        meeting.startVoting();
    }

    @Transactional
    public void vote(Long meetingId, Long userId, VoteRequest request) {
        Meetings meeting = getMeeting(meetingId);

        if (meeting.getVoteStatus() != VoteStatus.IN_PROGRESS) {
            throw new IllegalArgumentException("현재 투표를 진행할 수 없습니다.");
        }

        validateMember(meetingId, userId);

        CandidateRegions region = candidateRegionsRepository
                .findById(request.getRegionId())
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 후보 지역입니다."));

        if (!region.getMeeting().getId().equals(meetingId)) {
            throw new IllegalArgumentException("해당 모임에 등록된 후보 지역이 아닙니다.");
        }

        Users user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        RegionVotes existingVote = regionVotesRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElse(null);

        if (existingVote != null) {
            existingVote.changeRegion(region);
        } else {
            RegionVotes newVote = new RegionVotes(meeting, user, region);
            regionVotesRepository.save(newVote);
        }
    }

    @Transactional
    public VoteStatusResponse getVoteStatus(Long meetingId) {
        Meetings meeting = getMeeting(meetingId);

        List<CandidateRegions> regions =
                candidateRegionsRepository.findAllByMeeting_Id(meetingId);

        long totalVotes = regionVotesRepository.countByMeeting_Id(meetingId);

        List<VoteStatusResponse.RegionVoteResponse> regionResponses = regions.stream()
                .map(region -> {
                    long count = regionVotesRepository
                            .countByMeeting_IdAndRegion_Id(meetingId, region.getId());

                    double percentage = totalVotes == 0
                            ? 0.0
                            : Math.round((double) count / totalVotes * 1000) / 10.0;

                    return new VoteStatusResponse.RegionVoteResponse(
                            region.getId(),
                            region.getRegionName(),
                            count,
                            percentage
                    );
                })
                .toList();

        return new VoteStatusResponse(
                meetingId,
                meeting.getVoteStatus().name(),
                totalVotes,
                regionResponses
        );
    }

    @Transactional
    public VoteConfirmResponse confirmVoting(Long meetingId, Long userId) {
        Meetings meeting = getMeeting(meetingId);

        if (meeting.getVoteStatus() != VoteStatus.IN_PROGRESS) {
            throw new IllegalArgumentException("진행 중인 투표가 아닙니다.");
        }

        List<CandidateRegions> regions =
                candidateRegionsRepository.findAllByMeeting_Id(meetingId);

        if (regions.isEmpty()) {
            throw new IllegalArgumentException("등록된 후보 지역이 없습니다.");
        }

        long totalVotes = regionVotesRepository.countByMeeting_Id(meetingId);

        if (totalVotes == 0) {
            throw new IllegalArgumentException("투표 결과가 없어 확정할 수 없습니다.");
        }

        CandidateRegions winner = null;
        long maxVotes = 0;
        boolean isTie = false;

        for (CandidateRegions region : regions) {
            long count = regionVotesRepository
                    .countByMeeting_IdAndRegion_Id(meetingId, region.getId());

            if (count > maxVotes) {
                maxVotes = count;
                winner = region;
                isTie = false;
            } else if (count == maxVotes) {
                isTie = true;
            }
        }

        if (isTie) {
            throw new IllegalArgumentException("동점인 지역이 있어 결과를 확정할 수 없습니다.");
        }

        meeting.completeVoting(winner);

        return new VoteConfirmResponse(
                meetingId,
                winner.getId(),
                winner.getRegionName(),
                meeting.getVoteStatus().name()
        );
    }

    @Transactional(readOnly = true)
    public VoteResultResponse getVoteResult(Long meetingId, Long userId) {
        // 이 모임에서 직접 투표한 사용자인지 확인합니다.
        regionVotesRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("접근할 수 없는 모임입니다."));

        Meetings meeting = getMeeting(meetingId);

        if (meeting.getVoteStatus() != VoteStatus.COMPLETED) {
            throw new IllegalArgumentException("아직 투표 결과가 확정되지 않았습니다.");
        }

        // 투표를 확정할 때 모임에 저장한 우승 지역을 읽습니다.
        CandidateRegions region = meeting.getConfirmedRegion();

        if (region == null) {
            throw new IllegalStateException("모임에 확정된 지역이 저장되어 있지 않습니다.");
        }

        CandidateRegionResponse regionResponse = CandidateRegionResponse.builder()
                .id(region.getId())
                .regionName(region.getRegionName())
                .latitude(region.getLatitude())
                .longitude(region.getLongitude())
                .recommendationRank(region.getRecommendationRank())
                .isRecommendation(region.getIsRecommendation())
                .build();

        return VoteResultResponse.builder()
                .meetingId(meeting.getId())
                .region(regionResponse)
                .build();
    }

    private Meetings getMeeting(Long meetingId) {
        return meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("모임을 찾을 수 없습니다."));
    }

    private void validateMember(Long meetingId, Long userId) {
        if (!meetingMembersRepository.existsByMeeting_idAndUser_id(meetingId, userId)) {
            throw new IllegalArgumentException("모임 참여자만 투표할 수 있습니다.");
        }
    }
}