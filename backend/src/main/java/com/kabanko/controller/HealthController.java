package com.kabanko.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final String version;

    public HealthController(@Value("${kabanko.version:1.10.0}") String version) {
        this.version = version;
    }

    @GetMapping
    public Map<String, String> health() {
        return Map.of("status", "UP", "app", "KabanKo", "version", version);
    }
}
