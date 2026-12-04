package com.example.gather.controller;

import com.example.gather.entity.Users;
import com.example.gather.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import com.example.gather.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final UserService userService;

    // 로그인한 사용자 정보 조회
    @GetMapping("/me")
    public Map<String, Object> getMyInfo(Authentication authentication) {

        Long userId = Long.parseLong(authentication.getName());

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "사용자를 찾을 수 없습니다."
                ));

        Map<String, Object> response = new HashMap<>();
        response.put("userId", user.getId());
        response.put("name", user.getName());
        response.put("email", user.getEmail());
        response.put("createdAt", user.getCreatedAt());

        return response;
    }

    // 인증 접근 테스트
    @GetMapping("/private-test")
    public Map<String, Object> privateTest(Authentication authentication) {

        return Map.of(
                "userId", authentication.getName(),
                "message", "로그인 사용자만 접근할 수 있습니다."
        );
    }

    @Value("${app.auth.cookie.secure}")
    private boolean cookieSecure;

    @Value("${app.auth.cookie.same-site}")
    private String cookieSameSite;

    // 회원 탈퇴
    @DeleteMapping("/me")
    public ResponseEntity<Void> withdraw(
            Authentication authentication
    ) {
        Long userId = Long.parseLong(authentication.getName());

        // 회원 탈퇴 처리
        userService.withdraw(userId);

        // accessToken 쿠키 만료
        ResponseCookie cookie = ResponseCookie.from("accessToken", "")
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/")
                .sameSite(cookieSameSite)
                .maxAge(Duration.ZERO)
                .build();

        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .build();
    }
}
