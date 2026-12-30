package com.anucode.dispensary.exception;

public class ClinicalTermAlreadyExistsException extends RuntimeException {
    public ClinicalTermAlreadyExistsException(String term) {
        super("'" + term + "' is already in the list");
    }
}
