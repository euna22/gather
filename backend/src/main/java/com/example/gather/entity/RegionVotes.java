package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "region_votes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RegionVotes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "vote_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_id", nullable = false)
    private Meetings meeting;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "region_id", nullable = false)
    private CandidateRegions region;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public RegionVotes(Meetings meeting, Users user, CandidateRegions region) {
        this.meeting = meeting;
        this.user = user;
        this.region = region;
    }

    public void changeRegion(CandidateRegions region) {
        this.region = region;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
