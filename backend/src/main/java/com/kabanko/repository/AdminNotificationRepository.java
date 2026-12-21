package com.kabanko.repository;

import com.kabanko.domain.entity.AdminNotification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AdminNotificationRepository extends JpaRepository<AdminNotification, Long> {

    List<AdminNotification> findTop30ByOrderByCreatedAtDescIdDesc();

    long countByReadFalse();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE AdminNotification n SET n.read = true WHERE n.read = false")
    int markAllRead();
}
