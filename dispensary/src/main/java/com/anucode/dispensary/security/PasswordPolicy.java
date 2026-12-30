package com.anucode.dispensary.security;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The password rules, in one place. Used when a user chooses a password and to make temporary passwords.
 * The frontend shows the same rules as a live checklist (ChangePasswordPage).
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 128;
    public static final int TEMPORARY_LENGTH = 12;

    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnpqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SYMBOLS = "!@#$%^&*-_=+?";
    private static final String ALL = UPPER + LOWER + DIGITS + SYMBOLS;

    private static final SecureRandom RANDOM = new SecureRandom();

    private PasswordPolicy() {
    }

    /** Returns the rules the password breaks, in plain words; empty when it is acceptable. */
    public static List<String> validate(String password, String username) {
        List<String> broken = new ArrayList<>();
        String p = password == null ? "" : password;
        if (p.length() < MIN_LENGTH) broken.add("at least " + MIN_LENGTH + " characters");
        if (p.length() > MAX_LENGTH) broken.add("at most " + MAX_LENGTH + " characters");
        if (p.chars().noneMatch(Character::isUpperCase)) broken.add("an uppercase letter");
        if (p.chars().noneMatch(Character::isLowerCase)) broken.add("a lowercase letter");
        if (p.chars().noneMatch(Character::isDigit)) broken.add("a number");
        if (p.chars().allMatch(Character::isLetterOrDigit)) broken.add("a symbol");
        if (username != null && !p.isEmpty() && p.equalsIgnoreCase(username)) broken.add("not the same as the username");
        return broken;
    }

    /** A random temporary password that always meets the rules. Look-alike characters (0/O, 1/l/I) are left out. */
    public static String generateTemporary() {
        List<Character> chars = new ArrayList<>(TEMPORARY_LENGTH);
        chars.add(pick(UPPER));
        chars.add(pick(LOWER));
        chars.add(pick(DIGITS));
        chars.add(pick(SYMBOLS));
        while (chars.size() < TEMPORARY_LENGTH) {
            chars.add(pick(ALL));
        }
        Collections.shuffle(chars, RANDOM);
        StringBuilder sb = new StringBuilder(TEMPORARY_LENGTH);
        chars.forEach(sb::append);
        return sb.toString();
    }

    private static char pick(String from) {
        return from.charAt(RANDOM.nextInt(from.length()));
    }
}
