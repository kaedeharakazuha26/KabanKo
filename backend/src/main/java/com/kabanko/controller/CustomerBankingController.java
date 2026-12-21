package com.kabanko.controller;

import com.kabanko.domain.dto.CashInRequest;
import com.kabanko.domain.dto.TransactionReceipt;
import com.kabanko.domain.dto.TransferRequest;
import com.kabanko.dto.banking.DashboardResponse;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.dto.banking.RecentContactDto;
import com.kabanko.dto.banking.RecipientLookupResponse;
import com.kabanko.dto.banking.TransactionHistoryItemDto;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.CustomerBankingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer")
public class CustomerBankingController {

    private final CustomerBankingService customerBankingService;

    public CustomerBankingController(CustomerBankingService customerBankingService) {
        this.customerBankingService = customerBankingService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardResponse> getDashboard(
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(customerBankingService.getDashboard(principal.getUserId()));
    }

    @PostMapping("/cash-in")
    public ResponseEntity<TransactionReceipt> cashIn(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody CashInRequest request
    ) {
        return ResponseEntity.ok(customerBankingService.cashIn(principal.getUserId(), request));
    }

    @GetMapping("/contacts/recent")
    public ResponseEntity<List<RecentContactDto>> getRecentContacts(
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(customerBankingService.getRecentContacts(principal.getUserId()));
    }

    @GetMapping("/accounts/lookup")
    public ResponseEntity<RecipientLookupResponse> lookupRecipient(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @RequestParam("accountNumber") String accountNumber
    ) {
        return ResponseEntity.ok(customerBankingService.lookupRecipient(principal.getUserId(), accountNumber));
    }

    @PostMapping("/transfers")
    public ResponseEntity<TransactionReceipt> transfer(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody TransferRequest request
    ) {
        return ResponseEntity.ok(customerBankingService.transfer(principal.getUserId(), request));
    }

    @GetMapping("/transactions")
    public ResponseEntity<PagedResponse<TransactionHistoryItemDto>> getTransactionHistory(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @RequestParam(name = "filter", defaultValue = "ALL") String filter,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(
                customerBankingService.getTransactionHistory(principal.getUserId(), filter, page, size)
        );
    }
}
