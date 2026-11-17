package com.example.gather.security;

import com.example.gather.repository.MeetingMembersRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
@RequiredArgsConstructor
public class MeetingAccessValidator {

    private final MeetingMembersRepository meetingMembersRepository;

    public void validate(AuthPrincipal principal, Long meetingId) {
        if(principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증이 필요합니다.");
        }
        if(principal.isUser()) {
            boolean isMember = meetingMembersRepository.existsByMeeting_idAndUser_id(meetingId, principal.id());

            if(!isMember) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "해당 모임의 참여자가 아닙니다.");
            }
        } else if(principal.isGuest()) {
            if(!meetingId.equals(principal.meetingId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "해당 모임의 참여자가 아닙니다.");
            }
        }
    }
}
