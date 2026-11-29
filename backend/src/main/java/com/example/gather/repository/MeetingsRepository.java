package com.example.gather.repository;

import com.example.gather.entity.Meetings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MeetingsRepository extends JpaRepository<Meetings, Long> {
    boolean existsByInviteCode(String inviteCode);
    Optional<Meetings> findByInviteCode(String inviteCode);
}
