package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "meeting_availability")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MeetingAvailability {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "availability_id")
    private Long id;

    // 가능 시간을 입력한 참여자
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_member_id", nullable = false)
    private MeetingMembers meetingMember;

    // 가능 날짜
    @Column(name = "available_date", nullable = false)
    private LocalDate date;

    // 시작 시간 (분 단위)
    @Column(name = "start_minute", nullable = false)
    private Integer startMinute;

    // 종료 시간 (분 단위)
    @Column(name = "end_minute", nullable = false)
    private Integer endMinute;
}
