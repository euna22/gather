package com.example.gather.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class MeetingPlacesShareRequest {

    private List<Long> placeIds;
}
