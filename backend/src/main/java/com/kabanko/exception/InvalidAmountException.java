package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class InvalidAmountException extends KaBankoException {

    public static final String WITTY_MESSAGE = "Even imaginary money has limits.";

    public InvalidAmountException(String message) {
        super(HttpStatus.BAD_REQUEST, message, WITTY_MESSAGE);
    }
}
