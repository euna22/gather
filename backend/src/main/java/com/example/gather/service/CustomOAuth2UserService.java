package com.example.gather.service;

import com.example.gather.entity.Users;
import com.example.gather.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest)
            throws OAuth2AuthenticationException {

        // 소셜 플랫폼에서 사용자 정보 가져오기
        OAuth2User oAuth2User = super.loadUser(userRequest);

        // 어떤 소셜 로그인을 사용했는지 확인
        String registrationId = userRequest
                .getClientRegistration()
                .getRegistrationId();

        // 사용자 정보 추출
        Map<String, Object> attributes = oAuth2User.getAttributes();

        String email = null;
        String name = null;
        String socialId = null;

        if (registrationId.equals("google")) {

            socialId = String.valueOf(attributes.get("sub"));
            email = (String) attributes.get("email");
            name = (String) attributes.get("name");

        } else if (registrationId.equals("kakao")) {

            socialId = String.valueOf(attributes.get("id"));

            Map<String, Object> kakaoAccount =
                    (Map<String, Object>) attributes.get("kakao_account");

            if (kakaoAccount != null) {
                email = (String) kakaoAccount.get("email");

                Map<String, Object> profile =
                        (Map<String, Object>) kakaoAccount.get("profile");

                if (profile != null) {
                    name = (String) profile.get("nickname");
                }
            }

        } else {
            throw new OAuth2AuthenticationException("지원하지 않는 로그인 방식입니다.");
        }

        // 기존 회원 검색
        Users user;

        if (registrationId.equals("google")) {
            user = userRepository.findByGoogleId(socialId)
                    .orElse(null);
        } else {
            user = userRepository.findByKakaoId(socialId)
                    .orElse(null);
        }

        // 신규 회원이라면 DB에 저장
        if (user == null) {
            user = new Users(
                    email,
                    name,
                    registrationId.equals("kakao") ? socialId : null,
                    registrationId.equals("google") ? socialId : null
            );

            userRepository.save(user);
        }

        return oAuth2User;
    }
}
