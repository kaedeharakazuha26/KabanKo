package com.kabanko.exception;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public final class ApiErrorResponse {

    private final Instant timestamp;
    private final int status;
    private final String error;
    private final String message;
    private final String wittyMessage;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private final Map<String, String> fieldErrors;

    public ApiErrorResponse(Instant timestamp, int status, String error, String message, String wittyMessage) {
        this(timestamp, status, error, message, wittyMessage, null);
    }

    public ApiErrorResponse(
            Instant timestamp,
            int status,
            String error,
            String message,
            String wittyMessage,
            Map<String, String> fieldErrors
    ) {
        this.timestamp = timestamp;
        this.status = status;
        this.error = error;
        this.message = message;
        this.wittyMessage = wittyMessage;
        this.fieldErrors = fieldErrors == null
                ? null
                : Collections.unmodifiableMap(new LinkedHashMap<>(fieldErrors));
    }

    public Instant getTimestamp() {
        return timestamp;
    }

    public int getStatus() {
        return status;
    }

    public String getError() {
        return error;
    }

    public String getMessage() {
        return message;
    }

    public String getWittyMessage() {
        return wittyMessage;
    }

    public Map<String, String> getFieldErrors() {
        return fieldErrors;
    }
}
