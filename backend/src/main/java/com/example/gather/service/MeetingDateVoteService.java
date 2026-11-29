package com.example.gather.service;

import com.example.gather.dto.MeetingDateCandidateRequest;
import com.example.gather.dto.MeetingDateCandidateResponse;
import com.example.gather.entity.MeetingDateCandidate;
import com.example.gather.entity.MeetingDateVote;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.repository.MeetingDateCandidateRepository;
import com.example.gather.repository.MeetingDateVoteRepository;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.security.AuthPrincipal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class MeetingDateVoteService {

    private final MeetingDateCandidateRepository candidateRepository;
    private final MeetingDateVoteRepository voteRepository;
    private final MeetingMembersRepository meetingMembersRepository;

    public MeetingDateVoteService(
            MeetingDateCandidateRepository candidateRepository,
            MeetingDateVoteRepository voteRepository,
            MeetingMembersRepository meetingMembersRepository
    ) {
        this.candidateRepository = candidateRepository;
        this.voteRepository = voteRepository;
        this.meetingMembersRepository = meetingMembersRepository;
    }

    // 날짜 후보 등록
    public MeetingDateCandidateResponse addCandidate(
            Long meetingId,
            MeetingDateCandidateRequest request,
            AuthPrincipal principal
    ) {
        MeetingMembers member = getMeetingMember(meetingId, principal);

        if (candidateRepository.existsByMeeting_IdAndCandidateDatetime(
                meetingId, request.candidateDatetime())) {
            throw new IllegalArgumentException("이미 등록된 날짜 후보입니다.");
        }

        MeetingDateCandidate candidate = MeetingDateCandidate.createCandidate(
                member.getMeeting(),
                request.candidateDatetime()
        );

        MeetingDateCandidate saved = candidateRepository.save(candidate);

        return MeetingDateCandidateResponse.from(saved, 0, false);
    }

    // 날짜 후보 조회
    @Transactional(readOnly = true)
    public List<MeetingDateCandidateResponse> getCandidates(
            Long meetingId,
            AuthPrincipal principal
    ) {
        MeetingMembers member = getMeetingMember(meetingId, principal);

        return candidateRepository
                .findAllByMeeting_IdOrderByCandidateDatetimeAsc(meetingId)
                .stream()
                .map(candidate -> {
                    long voteCount = voteRepository.countByCandidate_Id(
                            candidate.getId()
                    );

                    boolean votedByMe = voteRepository
                            .existsByCandidate_IdAndMeetingMember_Id(
                                    candidate.getId(),
                                    member.getId()
                            );

                    return MeetingDateCandidateResponse.from(
                            candidate,
                            voteCount,
                            votedByMe
                    );
                })
                .toList();
    }

    // 날짜 후보 투표
    public void vote(
            Long meetingId,
            Long candidateId,
            AuthPrincipal principal
    ) {
        MeetingMembers member = getMeetingMember(meetingId, principal);

        MeetingDateCandidate candidate = candidateRepository
                .findById(candidateId)
                .orElseThrow(() ->
                        new IllegalArgumentException("날짜 후보를 찾을 수 없습니다."));

        if (!candidate.getMeeting().getId().equals(meetingId)) {
            throw new IllegalArgumentException(
                    "해당 모임의 날짜 후보가 아닙니다."
            );
        }

        if (voteRepository.existsByCandidate_IdAndMeetingMember_Id(
                candidateId, member.getId())) {
            throw new IllegalArgumentException("이미 투표한 날짜입니다.");
        }

        MeetingDateVote vote = MeetingDateVote.createVote(candidate, member);
        voteRepository.save(vote);
    }

    // 날짜 후보 투표 취소
    public void cancelVote(
            Long meetingId,
            Long candidateId,
            AuthPrincipal principal
    ) {
        MeetingMembers member = getMeetingMember(meetingId, principal);

        MeetingDateCandidate candidate = candidateRepository
                .findById(candidateId)
                .orElseThrow(() ->
                        new IllegalArgumentException("날짜 후보를 찾을 수 없습니다."));

        if (!candidate.getMeeting().getId().equals(meetingId)) {
            throw new IllegalArgumentException(
                    "해당 모임의 날짜 후보가 아닙니다."
            );
        }

        MeetingDateVote vote = voteRepository
                .findByCandidate_IdAndMeetingMember_Id(
                        candidateId, member.getId()
                )
                .orElseThrow(() ->
                        new IllegalArgumentException("투표 내역이 없습니다."));

        voteRepository.delete(vote);
    }

    // 로그인 / 비회원 참여자 확인
    private MeetingMembers getMeetingMember(
            Long meetingId,
            AuthPrincipal principal
    ) {
        if (principal == null) {
            throw new IllegalArgumentException("인증 정보가 없습니다.");
        }

        if (principal.isGuest()) {
            // 비회원이 다른 모임에 접근하지 못하도록 확인
            if (!meetingId.equals(principal.meetingId())) {
                throw new IllegalArgumentException(
                        "해당 모임에 접근할 수 없습니다."
                );
            }

            return meetingMembersRepository
                    .findByIdAndMeeting_Id(principal.id(), meetingId)
                    .orElseThrow(() ->
                            new IllegalArgumentException(
                                    "모임 참여자를 찾을 수 없습니다."
                            ));
        }

        if (principal.isUser()) {
            return meetingMembersRepository
                    .findByMeeting_IdAndUser_Id(
                            meetingId, principal.id()
                    )
                    .orElseThrow(() ->
                            new IllegalArgumentException(
                                    "해당 모임의 참여자가 아닙니다."
                            ));
        }

        throw new IllegalArgumentException("잘못된 인증 유형입니다.");
    }
}