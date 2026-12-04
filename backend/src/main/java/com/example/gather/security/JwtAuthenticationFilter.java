package com.example.gather.security;

import com.example.gather.repository.MeetingMembersRepository;      // 추가
import com.example.gather.util.ParticipantTokenUtil;
import com.example.gather.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.Cookie;

import lombok.RequiredArgsConstructor;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final MeetingMembersRepository meetingMembersRepository;
    private final UserRepository userRepository;
    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        // HTTP 요청 헤더에서 토큰 가져오기
        String authorizationHeader = request.getHeader("Authorization");
        String participantToken = request.getHeader("X-Participant-Token");

        // accessToken 쿠키 확인
        String accessToken = null;

        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if ("accessToken".equals(cookie.getName())) {
                    accessToken = cookie.getValue();
                    break;
                }
            }
        }

// Authorization 헤더 우선, 없으면 쿠키 사용
        String jwtToken = null;

        if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {
            jwtToken = authorizationHeader.substring(7);
        } else if (accessToken != null && !accessToken.isBlank()) {
            jwtToken = accessToken;
        }

        AuthPrincipal principal = null;
        String role = null;

        if (jwtToken != null && jwtTokenProvider.validateToken(jwtToken)) {

            // 로그인 사용자 (JWT 헤더 또는 쿠키)
            Long userId = Long.valueOf(
                    jwtTokenProvider.getUserId(jwtToken));

            // 실제 회원이고 탈퇴하지 않은 경우에만 인증
            if (userRepository.existsByIdAndWithdrawnFalse(userId)) {

                principal = AuthPrincipal.user(userId);
                role = "ROLE_USER";
            }

        } else if (participantToken != null && !participantToken.isBlank()) {

            String hashed = ParticipantTokenUtil.hashToken(participantToken);

            principal = meetingMembersRepository.findByParticipantToken(hashed)
                    .map(m -> AuthPrincipal.guest(m.getId(), m.getMeeting().getId()))
                    .orElse(null);

            role = "ROLE_GUEST";
        }

        if (principal != null) {
            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            principal, null, List.of(new SimpleGrantedAuthority(role)));
            authentication.setDetails(
                    new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authentication);
        }

        filterChain.doFilter(request, response);
    }
}
