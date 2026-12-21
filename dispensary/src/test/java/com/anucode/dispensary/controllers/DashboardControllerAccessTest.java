package com.anucode.dispensary.controllers;

import com.anucode.dispensary.security.Permissions;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Every dashboard endpoint needs its permission (users without it get 403 from method security), and
 * My day endpoints never accept a doctor id, so a doctor can only ever see their own figures.
 */
class DashboardControllerAccessTest {

    private static List<Method> endpoints() {
        return Arrays.stream(DashboardController.class.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(GetMapping.class))
                .toList();
    }

    private static String path(Method m) {
        return m.getAnnotation(GetMapping.class).value()[0];
    }

    @Test
    void myDayEndpointsNeedTheDoctorPermission() {
        List<Method> doctor = endpoints().stream().filter(m -> path(m).startsWith("/doctor/")).toList();
        assertEquals(7, doctor.size());
        for (Method m : doctor) {
            PreAuthorize rule = m.getAnnotation(PreAuthorize.class);
            assertNotNull(rule, path(m));
            assertEquals("hasAuthority('" + Permissions.DASHBOARD_DOCTOR_VIEW + "')", rule.value(), path(m));
        }
    }

    @Test
    void clinicEndpointsNeedTheOwnerPermission() {
        List<Method> owner = endpoints().stream().filter(m -> path(m).startsWith("/owner/")).toList();
        assertEquals(7, owner.size());
        for (Method m : owner) {
            PreAuthorize rule = m.getAnnotation(PreAuthorize.class);
            assertNotNull(rule, path(m));
            assertEquals("hasAuthority('" + Permissions.DASHBOARD_OWNER_VIEW + "')", rule.value(), path(m));
        }
    }

    @Test
    void myDayEndpointsDoNotAcceptADoctorId() {
        for (Method m : endpoints()) {
            if (!path(m).startsWith("/doctor/")) continue;
            for (Parameter p : m.getParameters()) {
                RequestParam param = p.getAnnotation(RequestParam.class);
                String name = param != null && !param.value().isEmpty() ? param.value() : p.getName();
                assertFalse(name.toLowerCase().contains("doctor"), path(m) + " takes " + name);
            }
        }
    }

    @Test
    void everyEndpointIsAGet() {
        for (Method m : DashboardController.class.getDeclaredMethods()) {
            if (java.lang.reflect.Modifier.isPublic(m.getModifiers())) {
                assertTrue(m.isAnnotationPresent(GetMapping.class), m.getName() + " must be read-only");
            }
        }
    }
}
