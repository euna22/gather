package com.example.gather.config;

import com.example.gather.security.JwtAuthenticationFilter;
import com.example.gather.security.OAuth2LoginSuccessHandler;
import com.example.gather.service.CustomOAuth2UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final CustomOAuth2UserService customOAuth2UserService;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/",
                                "/error",
                                "/api/auth/**",
                                "/oauth2/**",
                                "/login/**"
                        ).permitAll()

                        // 비회원 모임 조회 허용
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/meetings",
                                "/api/meetings/**"
                        ).permitAll()

                        // 모임 참여: 로그인/비로그인 모두 허용
                        .requestMatchers(HttpMethod.POST, "/api/meetings/*/join").permitAll()

                        // 회원 전용 API
                        .requestMatchers("/api/users/**").hasRole("USER")

                        // 나머지는 인증 필요 (반드시 맨 마지막)
                        .anyRequest().authenticated()
                )
                .oauth2Login(oauth2 -> oauth2
                        .userInfoEndpoint(userInfo -> userInfo
                                .userService(customOAuth2UserService)
                        )
                        .successHandler(oAuth2LoginSuccessHandler)
                )
                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                )
                .formLogin(form -> form.disable());

        return http.build();
    }

    @Bean
    public ApplicationRunner checkOAuth2(
            ClientRegistrationRepository repository) {
        return args -> {
            System.out.println(">>> GOOGLE: "
                    + repository.findByRegistrationId("google"));
            System.out.println(">>> KAKAO: "
                    + repository.findByRegistrationId("kakao"));
        };
    }
}
