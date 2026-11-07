package com.example.gather.security;

import com.example.gather.entity.Users;
import com.example.gather.repository.UserRepository;
import tools.jackson.databind.json.JsonMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final JsonMapper jsonMapper;

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException, ServletException {

        OAuth2AuthenticationToken oauthToken =
                (OAuth2AuthenticationToken) authentication;

        OAuth2User oauth2User =
                (OAuth2User) authentication.getPrincipal();

        String registrationId =
                oauthToken.getAuthorizedClientRegistrationId();

        Map<String, Object> attributes = oauth2User.getAttributes();

        String socialId;
        Users user;

        if (registrationId.equals("google")) {

            socialId = String.valueOf(attributes.get("sub"));

            user = userRepository.findByGoogleId(socialId)
                    .orElseThrow(() ->
                            new IllegalStateException("Google 사용자를 찾을 수 없습니다."));

        } else if (registrationId.equals("kakao")) {

            socialId = String.valueOf(attributes.get("id"));

            user = userRepository.findByKakaoId(socialId)
                    .orElseThrow(() ->
                            new IllegalStateException("Kakao 사용자를 찾을 수 없습니다."));

        } else {
            throw new IllegalStateException("지원하지 않는 로그인입니다.");
        }

        String accessToken =
                jwtTokenProvider.createToken(String.valueOf(user.getId()));

        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("application/json;charset=UTF-8");

        jsonMapper.writeValue(
                response.getWriter(),
                Map.of(
                        "accessToken", accessToken,
                        "tokenType", "Bearer",
                        "userId", user.getId()
                )
        );
    }
}

