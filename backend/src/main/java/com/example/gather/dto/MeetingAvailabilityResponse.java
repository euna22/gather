package com.example.gather.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

@Getter
@AllArgsConstructor
public class MeetingAvailabilityResponse {

    private Long memberId;
    private String participantName;
    private List<DateAvailabilityResponse> dates;

    @Getter
    @AllArgsConstructor
    public static class DateAvailabilityResponse {

        private LocalDate date;
        private List<TimeRangeResponse> timeRanges;
    }

    @Getter
    @AllArgsConstructor
    public static class TimeRangeResponse {

        private Integer startMinute;
        private Integer endMinute;
    }
}
