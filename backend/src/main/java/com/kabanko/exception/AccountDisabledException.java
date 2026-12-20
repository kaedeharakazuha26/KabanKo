package com.kabanko.exception;

import org.springframework.http.HttpStatus;

public class AccountDisabledException extends KaBankoException {

    public static final String WITTY_MESSAGE = "Account on timeout. Contact an admin to unfreeze your kaban.";

    public AccountDisabledException(String message) {
        super(HttpStatus.FORBIDDEN, message, WITTY_MESSAGE);
    }
}
