package com.example.gather.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "meeting_date_candidates")
public class MeetingDateCandidate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "candidate_id")
    private Long id;

    // 어떤 모임의 날짜 후보인지
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_id", nullable = false)
    private Meetings meeting;

    // 후보 날짜 및 시간
    @Column(name = "candidate_datetime", nullable = false)
    private LocalDateTime candidateDatetime;

    // 후보 등록 시간
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected MeetingDateCandidate() {
    }

    public MeetingDateCandidate(Meetings meeting, LocalDateTime candidateDatetime) {
        this.meeting = meeting;
        this.candidateDatetime = candidateDatetime;
        this.createdAt = LocalDateTime.now();
    }

    public static MeetingDateCandidate createCandidate(
            Meetings meeting,
            LocalDateTime candidateDatetime
    ) {
        return new MeetingDateCandidate(meeting, candidateDatetime);
    }

    public Long getId() {
        return id;
    }

    public Meetings getMeeting() {
        return meeting;
    }

    public LocalDateTime getCandidateDatetime() {
        return candidateDatetime;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
