package com.example.gather.service;

import com.example.gather.entity.Users;
import com.example.gather.entity.MeetingMembers;
import com.example.gather.repository.UserRepository;
import com.example.gather.repository.MeetingMembersRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final MeetingMembersRepository meetingMembersRepository;

    // 회원 탈퇴
    @Transactional
    public void withdraw(Long userId) {

        // 1. 회원 조회
        Users user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "사용자를 찾을 수 없습니다."
                        )
                );

        // 2. 해당 회원이 참여 중인 모임 조회
        List<MeetingMembers> members =
                meetingMembersRepository.findAllByUser_Id(userId);

        // 3. 모임 참여 정보 익명화
        for (MeetingMembers member : members) {
            member.anonymizeMember();
        }

        // 4. 회원 개인정보 익명화
        user.anonymize();
    }
}
