package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class InsufficientBalanceException extends KaBankoException {

    public static final String WITTY_MESSAGE = "Your dreams are bigger than your balance.";

    public InsufficientBalanceException(String message) {
        super(HttpStatus.BAD_REQUEST, message, WITTY_MESSAGE);
    }
}
