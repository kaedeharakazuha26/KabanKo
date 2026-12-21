package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class DuplicateResourceException extends KaBankoException {

    public static final String WITTY_MESSAGE = "Someone beat you to it. Pick another one.";

    public DuplicateResourceException(String message) {
        super(HttpStatus.CONFLICT, message, WITTY_MESSAGE);
    }

    public DuplicateResourceException(String message, String wittyMessage) {
        super(HttpStatus.CONFLICT, message, wittyMessage);
    }
}
