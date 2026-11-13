package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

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

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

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
}
