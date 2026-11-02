package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "user_preferences")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserPreferences {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "preference_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @Column(name = "time_weight", nullable = false)
    private BigDecimal timeWeight;

    @Column(name = "transfer_weight", nullable = false)
    private BigDecimal transferWeight;

    @Column(name = "cost_weight", nullable = false)
    private BigDecimal costWeight;
}
