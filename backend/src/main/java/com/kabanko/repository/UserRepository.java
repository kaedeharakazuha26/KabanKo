package com.kabanko.repository;

import com.kabanko.domain.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.tokenVersion = u.tokenVersion + 1, u.updatedAt = :updatedAt WHERE u.id = :id")
    int incrementTokenVersion(@Param("id") Long id, @Param("updatedAt") Instant updatedAt);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.passwordHash = :passwordHash, u.tokenVersion = u.tokenVersion + 1, u.updatedAt = :updatedAt WHERE u.id = :id")
    int updatePasswordAndIncrementTokenVersion(
            @Param("id") Long id,
            @Param("passwordHash") String passwordHash,
            @Param("updatedAt") Instant updatedAt
    );
}
