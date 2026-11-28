package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "saved_places")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SavedPlaces {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "place_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @Enumerated(EnumType.STRING)
    @Column(name = "input_type", nullable = false)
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

    public void updatePlace(
            InputType inputType, String url, String name,
            String regionName, String category,
            BigDecimal latitude, BigDecimal longitude, String memo) {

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
