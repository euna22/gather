
package com.example.gather.security;

import com.example.gather.entity.Users;
import com.example.gather.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;

    @Value("${frontend.redirect-url}")
    private String frontendUrl;

    @Value("${app.auth.cookie.secure}")
    private boolean cookieSecure;

    @Value("${app.auth.cookie.same-site}")
    private String cookieSameSite;

    @Value("${app.auth.app-redirect-url:gather://login-callback}")
    private String appRedirectUrl;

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

        Users user;

        if("google".equals(registrationId)) {

            String socialId = String.valueOf(attributes.get("sub"));

            user = userRepository.findByGoogleId(socialId)
                    .orElseThrow(() ->
                            new IllegalStateException("Google 사용자를 찾을 수 없습니다."));

        } else if("kakao".equals(registrationId)) {

            String socialId = String.valueOf(attributes.get("id"));

            user = userRepository.findByKakaoId(socialId)
                    .orElseThrow(() ->
                            new IllegalStateException("Kakao 사용자를 찾을 수 없습니다."));

        } else {
            throw new IllegalStateException("지원하지 않는 로그인입니다.");
        }

        String accessToken =
                jwtTokenProvider.createToken(String.valueOf(user.getId()));

        // 앱에서 시작한 로그인인지 확인
        var session = request.getSession(false);

        boolean isAppLogin = session != null
                && "APP".equals(session.getAttribute("OAUTH_CLIENT"));

        if (isAppLogin) {
            // 사용한 앱 로그인 표시 제거
            session.removeAttribute("OAUTH_CLIENT");

            // 앱 딥링크로 JWT 전달
            String redirectUrl = appRedirectUrl
                    + "#accessToken="
                    + URLEncoder.encode(accessToken, StandardCharsets.UTF_8);

            response.sendRedirect(redirectUrl);
            return;
        }

        // 웹 로그인은 기존 쿠키 방식 유지
        ResponseCookie cookie = ResponseCookie.from("accessToken", accessToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/")
                .sameSite(cookieSameSite)
                .maxAge(Duration.ofDays(1))
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        response.sendRedirect(frontendUrl);
    }
}
