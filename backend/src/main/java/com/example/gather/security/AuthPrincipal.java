package com.example.gather.security;

import java.security.Principal;

public record AuthPrincipal(Long id, String type, Long meetingId) implements Principal {

    public static AuthPrincipal user(Long userId) {
        return new AuthPrincipal(userId, "USER", null);
    }

    public static AuthPrincipal guest(Long memberId, Long meetingId) {
        return new AuthPrincipal(memberId, "GUEST", meetingId);
    }

    public boolean isGuest() { return "GUEST".equals(type); }
    public boolean isUser()  { return "USER".equals(type); }

    // authentication.getName()을 쓰던 기존 코드가 그대로 동작하도록
    @Override
    public String getName() { return String.valueOf(id); }
}
