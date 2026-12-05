package com.collegecontest.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Component
public class CorsOriginProperties {

    public static final String DEFAULT_ALLOWED_ORIGINS = ""
            + "http://localhost:3000,https://localhost:3000,"
            + "http://localhost:5173,https://localhost:5173,"
            + "http://localhost,https://localhost,"
            + "http://localhost:*,https://localhost:*,"
            + "http://127.0.0.1:3000,https://127.0.0.1:3000,"
            + "http://127.0.0.1:5173,https://127.0.0.1:5173,"
            + "http://127.0.0.1,https://127.0.0.1,"
            + "http://127.0.0.1:*,https://127.0.0.1:*,"
            + "http://184.192.193.74:3000,https://184.192.193.74:3000,"
            + "http://184.192.193.74,https://184.192.193.74,"
            + "http://184.192.193.74:*,https://184.192.193.74:*,"
            + "http://frontend,http://frontend:*,"
            + "http://*,https://*,http://*:*,https://*:*";

    @Value("${cors.allowed-origins:" + DEFAULT_ALLOWED_ORIGINS + "}")
    private String corsAllowedOrigins;

    public List<String> asList() {
        if (corsAllowedOrigins == null || corsAllowedOrigins.isBlank()) {
            return List.of("http://*", "https://*", "http://*:*", "https://*:*");
        }
        Set<String> origins = new LinkedHashSet<>();
        Arrays.stream(corsAllowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .forEach(origin -> {
                    String normalized = origin.endsWith("/") && origin.length() > 1
                            ? origin.substring(0, origin.length() - 1)
                            : origin;
                    origins.add(normalized);
                    if (normalized.startsWith("http://") && normalized.endsWith(":80")) {
                        origins.add(normalized.substring(0, normalized.length() - 3));
                    } else if (normalized.startsWith("https://") && normalized.endsWith(":443")) {
                        origins.add(normalized.substring(0, normalized.length() - 4));
                    }
                });
        if (origins.isEmpty()) {
            return List.of("http://*", "https://*", "http://*:*", "https://*:*");
        }
        return Collections.unmodifiableList(List.copyOf(origins));
    }

    public String[] asArray() {
        return asList().toArray(String[]::new);
    }
}
