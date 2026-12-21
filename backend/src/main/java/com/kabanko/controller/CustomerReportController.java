package com.kabanko.controller;

import com.kabanko.dto.banking.CreateProblemReportRequest;
import com.kabanko.dto.banking.ProblemReportDto;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.ProblemReportService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer/reports")
public class CustomerReportController {

    private final ProblemReportService problemReportService;

    public CustomerReportController(ProblemReportService problemReportService) {
        this.problemReportService = problemReportService;
    }

    @PostMapping
    public ResponseEntity<ProblemReportDto> submitReport(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody CreateProblemReportRequest request
    ) {
        ProblemReportDto created = problemReportService.submitReport(principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<ProblemReportDto>> getMyReports(
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(problemReportService.getCustomerReports(principal.getUserId()));
    }
}
