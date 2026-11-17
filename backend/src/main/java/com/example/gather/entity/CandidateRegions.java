package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "candidate_regions")
@Builder
@AllArgsConstructor
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CandidateRegions {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "region_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meeting_id", nullable = false)
    private Meetings meeting;

    @Column(name = "region_name", nullable = false)
    private String regionName;

    @Column(nullable = false, precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(nullable = false, precision = 10, scale = 7)
    private BigDecimal longitude;

    @Column(name = "recommendation_rank")
    private Integer recommendationRank;

    @Column(name = "is_recommendation", nullable = false)
    private Boolean isRecommendation;

    public void updateRegion(String regionName, BigDecimal latitude, BigDecimal longitude, Boolean isRecommendation) {
        if(regionName != null) {
            this.regionName = regionName;
        }
        if(latitude != null) {
            this.latitude = latitude;
        }
        if(longitude != null) {
            this.longitude = longitude;
        }
        if(isRecommendation != null) {
            this.isRecommendation = isRecommendation;
            this.recommendationRank = null;
        }
    }
}
