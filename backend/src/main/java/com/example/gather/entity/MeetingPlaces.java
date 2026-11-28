package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "meeting_places")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MeetingPlaces {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "meeting_place_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_id", nullable = false)
    private Meetings meeting;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    // 기존 저장 장소(SavedPlaces)를 공유할 경우
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "place_id")
    private SavedPlaces place;

    // 직접 모임에 장소를 추가할 경우
    @Enumerated(EnumType.STRING)
    @Column(name = "input_type")
    private InputType inputType;

    private String url;
    private String name;

    @Column(name = "region_name")
    private String regionName;

    private String category;

    @Column(precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(precision = 10, scale = 7)
    private BigDecimal longitude;

    private String memo;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // 기존 저장 장소(SavedPlaces)를 공유할 경우
    public static MeetingPlaces createShared(
            Meetings meeting,
            Users user,
            SavedPlaces place) {

        MeetingPlaces meetingPlace = new MeetingPlaces();
        meetingPlace.meeting = meeting;
        meetingPlace.user = user;
        meetingPlace.place = place;

        meetingPlace.inputType = place.getInputType();
        meetingPlace.url = place.getUrl();
        meetingPlace.name = place.getName();
        meetingPlace.regionName = place.getRegionName();
        meetingPlace.category = place.getCategory();
        meetingPlace.latitude = place.getLatitude();
        meetingPlace.longitude = place.getLongitude();
        meetingPlace.memo = place.getMemo();

        return meetingPlace;
    }

    public static MeetingPlaces createDirect(
            Meetings meeting,
            Users user,
            InputType inputType,
            String url, String name, String regionName,
            String category, BigDecimal latitude, BigDecimal longitude, String memo) {

        MeetingPlaces meetingPlace = new MeetingPlaces();
        meetingPlace.meeting = meeting;
        meetingPlace.user = user;
        meetingPlace.inputType = inputType;
        meetingPlace.url = url;
        meetingPlace.name = name;
        meetingPlace.regionName = regionName;
        meetingPlace.category = category;
        meetingPlace.latitude = latitude;
        meetingPlace.longitude = longitude;
        meetingPlace.memo = memo;

        return meetingPlace;
    }

    public void updateMeetingPlace(
            InputType inputType, String url, String name, String regionName,
            String category, BigDecimal latitude, BigDecimal longitude, String memo) {

        if(inputType != null) {
            this.inputType = inputType;
        }
        if(url != null) {
            this.url = url;
        }
        if(name != null) {
            this.name = name;
        }
        if(regionName != null) {
            this.regionName = regionName;
        }
        if(category != null) {
            this.category = category;
        }
        if(latitude != null) {
            this.latitude = latitude;
        }
        if(longitude != null) {
            this.longitude = longitude;
        }
        if(memo != null) {
            this.memo = memo;
        }
    }
}
