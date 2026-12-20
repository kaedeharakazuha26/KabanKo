package com.kabanko.repository;

import com.kabanko.domain.entity.AccountSecurityLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountSecurityLogRepository extends JpaRepository<AccountSecurityLog, Long> {
}
