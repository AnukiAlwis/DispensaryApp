package com.anucode.dispensary.security;

import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PasswordPolicyTest {

    @Test
    void acceptsAPasswordThatMeetsEveryRule() {
        assertEquals(List.of(), PasswordPolicy.validate("Clinic#2027", "hemantha"));
    }

    @Test
    void listsEveryBrokenRuleAtOnce() {
        List<String> broken = PasswordPolicy.validate("abc", "hemantha");
        assertTrue(broken.contains("at least 8 characters"));
        assertTrue(broken.contains("an uppercase letter"));
        assertTrue(broken.contains("a number"));
        assertTrue(broken.contains("a symbol"));
        assertFalse(broken.contains("a lowercase letter"));
    }

    @Test
    void refusesTheUsername() {
        assertTrue(PasswordPolicy.validate("Doctor#01", "doctor#01").contains("not the same as the username"));
    }

    @Test
    void demoPasswordBreaksTheRules() {
        // password123 keeps working for login; the rules apply only when a password is chosen
        assertFalse(PasswordPolicy.validate("password123", "doctor").isEmpty());
    }

    @RepeatedTest(50)
    void temporaryPasswordAlwaysMeetsTheRules() {
        String temporary = PasswordPolicy.generateTemporary();
        assertEquals(PasswordPolicy.TEMPORARY_LENGTH, temporary.length());
        assertEquals(List.of(), PasswordPolicy.validate(temporary, "someone"));
    }

    @Test
    void temporaryPasswordsDiffer() {
        assertNotEquals(PasswordPolicy.generateTemporary(), PasswordPolicy.generateTemporary());
    }
}
