package com.example.gather.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "meeting_date_votes",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_date_candidate_member",
                        columnNames = {"candidate_id", "meeting_member_id"}
                )
        }
)
public class MeetingDateVote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "vote_id")
    private Long id;

    // 투표한 날짜 후보
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_id", nullable = false)
    private MeetingDateCandidate candidate;

    // 투표한 참여자 (로그인 / 비회원 공통)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_member_id", nullable = false)
    private MeetingMembers meetingMember;

    // 투표 시간
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected MeetingDateVote() {
    }

    public MeetingDateVote(
            MeetingDateCandidate candidate,
            MeetingMembers meetingMember
    ) {
        this.candidate = candidate;
        this.meetingMember = meetingMember;
        this.createdAt = LocalDateTime.now();
    }

    public static MeetingDateVote createVote(
            MeetingDateCandidate candidate,
            MeetingMembers meetingMember
    ) {
        return new MeetingDateVote(candidate, meetingMember);
    }

    public Long getId() {
        return id;
    }

    public MeetingDateCandidate getCandidate() {
        return candidate;
    }

    public MeetingMembers getMeetingMember() {
        return meetingMember;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}