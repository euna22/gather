package com.example.gather.repository;

import com.example.gather.entity.Users;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<Users, Long> {

    Optional<Users> findByKakaoId(String kakaoId);

    Optional<Users> findByGoogleId(String googleId);

    Optional<Users> findByEmail(String email);

    boolean existsByIdAndWithdrawnFalse(Long id);
}
