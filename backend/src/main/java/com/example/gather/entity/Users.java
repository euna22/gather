package com.example.gather.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Users {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long id;

    @Column(name = "email", nullable = true, length = 255)
    private String email;

    @Column(name = "name", length = 20)
    private String name;

    @Column(name = "kakao_id", length = 40)
    private String kakaoId;

    @Column(name = "google_id", length = 40)
    private String googleId;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public Users(String email, String name, String kakaoId, String googleId) {
        this.email = email;
        this.name = name;
        this.kakaoId = kakaoId;
        this.googleId = googleId;
    }

    @Column(name = "is_withdrawn", nullable = false)
    private boolean withdrawn = false;

    @PrePersist
    protected  void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // 회원 탈퇴 시 개인정보 익명화
    public void anonymize() {
        this.name = "탈퇴한 회원";
        this.email = null;
        this.kakaoId = null;
        this.googleId = null;
        this.withdrawn = true;
    }
}
