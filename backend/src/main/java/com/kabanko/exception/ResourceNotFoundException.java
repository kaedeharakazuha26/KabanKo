package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends KaBankoException {

    public static final String WITTY_MESSAGE = "We looked everywhere in the vault. Nothing there.";

    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, message, WITTY_MESSAGE);
    }
}
