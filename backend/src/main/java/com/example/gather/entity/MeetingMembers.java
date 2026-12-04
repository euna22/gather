package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.math.BigDecimal;

@Entity
@Table(name = "meeting_members")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MeetingMembers {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "meeting_member_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_id", nullable = false)
    private Meetings meeting;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = true)
    private Users user;

    @Column(name = "is_owner", nullable = false)
    private Boolean isOwner;

    @Column(name = "participant_name")
    private String participantName;

    @Column(name = "participant_token", unique = true, length = 64)
    private String participantToken;

    @Column(name = "departure_name")
    private String departureName;

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

    @Column(name = "time_weight")
    private BigDecimal timeWeight;

    @Column(name = "transfer_weight")
    private BigDecimal transferWeight;

    @Column(name = "cost_weight")
    private BigDecimal costWeight;

    @PrePersist
    protected void onCreate() {
        this.joinedAt = LocalDateTime.now();
    }

    // 로그인 사용자 참여
    public static MeetingMembers createMember(
            Meetings meeting,
            Users user,
            boolean isOwner
    ) {
        MeetingMembers member = new MeetingMembers();
        member.meeting = meeting;
        member.user = user;
        member.participantName = user.getName();
        member.isOwner = isOwner;
        return member;
    }

    // 비회원 참여
    public static MeetingMembers createGuest(
            Meetings meeting,
            String participantName,
            String participantToken
    ) {
        MeetingMembers member = new MeetingMembers();
        member.meeting = meeting;
        member.user = null;
        member.isOwner = false;
        member.participantName = participantName;
        member.participantToken = participantToken;
        return member;
    }

    // 참여자 출발지 등록 및 수정
    public void updateDeparture(
            String departureName,
            Double latitude,
            Double longitude
    ) {
        this.departureName = departureName;
        this.latitude = latitude;
        this.longitude = longitude;
    }

    // 참여자 이동 선호도 등록 및 수정
    public void updatePreferences(
            BigDecimal timeWeight,
            BigDecimal transferWeight,
            BigDecimal costWeight
    ) {
        this.timeWeight = timeWeight;
        this.transferWeight = transferWeight;
        this.costWeight = costWeight;
    }

    // 회원 탈퇴 시 참여자 정보 익명화
    public void anonymizeMember() {
        this.user = null;
        this.participantName = "탈퇴한 회원";
        this.participantToken = null;
    }
}
