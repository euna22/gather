package com.example.gather.service;

import com.example.gather.dto.MeetingCreateRequest;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MeetingService {

    private final UserRepository userRepository;
    private final MeetingsRepository meetingsRepository;
    private final MeetingMembersRepository meetingMembersRepository;

    public MeetingService(UserRepository userRepository, MeetingsRepository meetingsRepository, MeetingMembersRepository meetingMembersRepository) {
        this.userRepository = userRepository;
        this.meetingsRepository = meetingsRepository;
        this.meetingMembersRepository = meetingMembersRepository;
    }

    @Transactional
    public Meetings createMeeting(Long userId, MeetingCreateRequest request) {

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        Meetings meeting = Meetings.builder()
                .title(request.getTitle())
                .createdBy(user)
                .build();
        Meetings savedMeeting = meetingsRepository.save(meeting);

        MeetingMembers meetingMember = MeetingMembers.builder()
                .meeting(savedMeeting)
                .isOwner(true)
                .user(user)
                .build();
        meetingMembersRepository.save(meetingMember);

        return savedMeeting;
    }
}
