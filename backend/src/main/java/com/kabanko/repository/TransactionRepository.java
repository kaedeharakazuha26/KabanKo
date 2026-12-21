package com.kabanko.repository;

import com.kabanko.domain.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    boolean existsByReferenceNumber(String referenceNumber);
}
