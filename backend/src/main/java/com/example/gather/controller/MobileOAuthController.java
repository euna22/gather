package com.example.gather.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;

@RestController
@RequestMapping("/api/auth/mobile")
public class MobileOAuthController {

    @GetMapping("/{provider}")
    public void mobileLogin(
            @PathVariable String provider,
            HttpServletRequest request,
            HttpServletResponse response
    ) throws IOException {

        if(!"google".equals(provider) && !"kakao".equals(provider)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 로그인입니다.");
        }

        // 이번 OAuth 로그인이 앱에서 시작됐음을 세션에 저장
        request.getSession(true).setAttribute("OAUTH_CLIENT", "APP");

        response.sendRedirect(
                request.getContextPath()
                        + "/oauth2/authorization/"
                        + provider
        );
    }
}