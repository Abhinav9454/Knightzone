package com.collegecontest.config;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.DefaultCorsProcessor;

import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorsConfigurationTest {

    @Test
    void defaultOriginPatternsAllowAllFrontendOriginsAndPorts() {
        CorsOriginProperties props = new CorsOriginProperties();
        ReflectionTestUtils.setField(props, "corsAllowedOrigins", CorsOriginProperties.DEFAULT_ALLOWED_ORIGINS);

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(props.asList());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        List<String> validOrigins = List.of(
                "http://localhost:3000",
                "https://localhost:3000",
                "http://localhost:5173",
                "http://localhost",
                "https://localhost",
                "http://127.0.0.1:3000",
                "http://127.0.0.1",
                "https://127.0.0.1",
                "http://184.192.193.74:3000",
                "https://184.192.193.74:3000",
                "http://184.192.193.74",
                "https://184.192.193.74",
                "http://184.192.193.74:5173",
                "http://frontend",
                "http://192.168.1.25:3000",
                "https://app.knightsbattlezone.com",
                "https://app.knightsbattlezone.com:8443"
        );

        for (String origin : validOrigins) {
            assertEquals(origin, configuration.checkOrigin(origin),
                    "Expected origin to be allowed: " + origin);
        }

        assertNull(configuration.checkOrigin("file://local"));
        assertNull(configuration.checkOrigin("null"));
        assertNotNull(configuration.checkHttpMethod(HttpMethod.PATCH));
        assertNotNull(configuration.checkHeaders(List.of("Authorization", "Content-Type", "X-Judge-Token", "Cache-Control")));
    }

    @Test
    void preflightAndCrossOriginRequestsSucceedViaDefaultCorsProcessor() throws IOException {
        CorsOriginProperties props = new CorsOriginProperties();
        ReflectionTestUtils.setField(props, "corsAllowedOrigins", CorsOriginProperties.DEFAULT_ALLOWED_ORIGINS);

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(props.asList());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        DefaultCorsProcessor processor = new DefaultCorsProcessor();

        for (String origin : List.of(
                "http://localhost:3000",
                "http://184.192.193.74:3000",
                "http://184.192.193.74",
                "https://184.192.193.74")) {
            MockHttpServletRequest preflight = new MockHttpServletRequest("OPTIONS", "/api/users/me");
            preflight.setServerName("184.192.193.74");
            preflight.setServerPort(8080);
            preflight.addHeader("Origin", origin);
            preflight.addHeader("Access-Control-Request-Method", "PATCH");
            preflight.addHeader("Access-Control-Request-Headers", "Authorization,Content-Type");

            MockHttpServletResponse response = new MockHttpServletResponse();
            assertTrue(processor.processRequest(configuration, preflight, response));
            assertEquals(200, response.getStatus());
            assertEquals(origin, response.getHeader("Access-Control-Allow-Origin"));
            assertEquals("true", response.getHeader("Access-Control-Allow-Credentials"));
        }
    }

    @Test
    void normalizesDefaultPorts80And443WhenConfiguredExplicitly() {
        CorsOriginProperties props = new CorsOriginProperties();
        ReflectionTestUtils.setField(
                props,
                "corsAllowedOrigins",
                "http://184.192.193.74:80/,https://184.192.193.74:443/,http://localhost:80");

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(props.asList());
        configuration.setAllowCredentials(true);

        assertEquals("http://184.192.193.74", configuration.checkOrigin("http://184.192.193.74"));
        assertEquals("https://184.192.193.74", configuration.checkOrigin("https://184.192.193.74"));
        assertEquals("http://localhost", configuration.checkOrigin("http://localhost"));
    }
}
