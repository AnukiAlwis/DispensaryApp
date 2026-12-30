package com.anucode.dispensary.exception;

/** Login refused (wrong username or password, disabled account): answered with 401. */
public class AuthenticationFailedException extends RuntimeException {
    public AuthenticationFailedException(String message) {
        super(message);
    }
}
