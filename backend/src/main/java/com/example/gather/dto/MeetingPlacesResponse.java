package com.example.gather.dto;

import com.example.gather.entity.InputType;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.SavedPlaces;
import com.example.gather.entity.Users;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@AllArgsConstructor
public class MeetingPlacesResponse {

    private Long meetingPlaceId;
    private Long meetingId;
    private Long userId;
    private Long placeId;

    private InputType inputType;
    private String url;
    private String name;
    private String regionName;
    private String category;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String memo;

    public MeetingPlacesResponse(Long id, Meetings meeting, Users user, SavedPlaces place) {
        this.meetingPlaceId = id;
        this.meetingId = meeting.getId();
        this.userId = user.getId();
        this.placeId = place.getId();

        this.inputType = place.getInputType();
        this.url = place.getUrl();
        this.name = place.getName();
        this.regionName = place.getRegionName();
        this.category = place.getCategory();
        this.latitude = place.getLatitude();
        this.longitude = place.getLongitude();
        this.memo = place.getMemo();
    }
}
