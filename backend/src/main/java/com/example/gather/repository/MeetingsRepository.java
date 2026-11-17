package com.example.gather.repository;

import com.example.gather.entity.Meetings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MeetingsRepository extends JpaRepository<Meetings, Long> {
}
