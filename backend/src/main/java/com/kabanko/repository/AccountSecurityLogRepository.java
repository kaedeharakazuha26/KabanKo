package com.kabanko.repository;

import com.kabanko.domain.entity.AccountSecurityLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AccountSecurityLogRepository extends JpaRepository<AccountSecurityLog, Long> {

    List<AccountSecurityLog> findTop20ByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    List<AccountSecurityLog> findTop50ByUserIdOrderByCreatedAtDescIdDesc(Long userId);
}
