package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "meetings")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Meetings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "meeting_id")
    private Long id;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "invite_code", unique = true, length = 8)
    private String inviteCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private Users createdBy;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "vote_status", nullable = false)
    private VoteStatus voteStatus = VoteStatus.NOT_STARTED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "confirmed_region_id")
    private CandidateRegions confirmedRegion;

    @Column(name = "voting_started_at")
    private LocalDateTime votingStartedAt;

    @Column(name = "voting_ended_at")
    private LocalDateTime votingEndedAt;

    @Column(name = "created_at")
    private LocalDateTime created_at;

    // 일정 제목 수정
    public void updateTitle(String title) {
        this.title = title;
    }

    // 초대 코드 변경 및 재발급
    public void updateInviteCode(String inviteCode) {
        this.inviteCode = inviteCode;
    }

    public void startVoting() {
        if(this.voteStatus != VoteStatus.NOT_STARTED) {
            throw new IllegalArgumentException("투표를 시작할 수 없습니다.");
        }
        this.voteStatus = VoteStatus.IN_PROGRESS;
        this.votingStartedAt = LocalDateTime.now();
    }

    public void completeVoting(CandidateRegions region) {
        if(this.voteStatus != VoteStatus.IN_PROGRESS) {
            throw new IllegalArgumentException("진행 중인 투표가 아닙니다.");
        }
        this.confirmedRegion = region;
        this.voteStatus = VoteStatus.COMPLETED;
        this.votingEndedAt = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        this.created_at = LocalDateTime.now();
    }

    public void clearConfirmedRegion() {
        this.confirmedRegion = null;
    }
}
