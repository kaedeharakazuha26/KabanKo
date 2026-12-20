package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class KaBankoException extends RuntimeException {

    private final HttpStatus status;
    private final String wittyMessage;

    public KaBankoException(HttpStatus status, String message, String wittyMessage) {
        super(message);
        this.status = status;
        this.wittyMessage = wittyMessage;
    }

    public KaBankoException(HttpStatus status, String message, String wittyMessage, Throwable cause) {
        super(message, cause);
        this.status = status;
        this.wittyMessage = wittyMessage;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getWittyMessage() {
        return wittyMessage;
    }
}
