package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
public class ConfirmScheduleRequest {

    private LocalDate date;
    private Integer startMinute;
    private Integer endMinute;
}