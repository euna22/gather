package com.example.gather.dto;

import com.example.gather.entity.MeetingSchedules;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Builder
public class ConfirmScheduleResponse {

    private Long meetingId;

    private LocalDate date;

    private Integer startMinute;

    private Integer endMinute;

    private LocalDateTime confirmedAt;

    public static ConfirmScheduleResponse from(
            MeetingSchedules schedule
    ) {
        return ConfirmScheduleResponse.builder()
                .meetingId(schedule.getMeeting().getId())
                .date(schedule.getDate())
                .startMinute(schedule.getStartTime())
                .endMinute(schedule.getEndTime())
                .confirmedAt(schedule.getCreatedAt())
                .build();
    }
}
