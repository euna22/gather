package com.example.gather.repository;

import com.example.gather.entity.MeetingMembers;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MeetingMemberRepository extends JpaRepository<MeetingMembers, Long> {
}
