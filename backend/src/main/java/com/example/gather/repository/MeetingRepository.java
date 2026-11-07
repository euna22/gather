package com.example.gather.repository;

import com.example.gather.entity.Meetings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MeetingRepository
        extends JpaRepository<Meetings, Long> {
}

