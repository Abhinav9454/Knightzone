package com.collegecontest.service;

import com.collegecontest.config.CorsOriginProperties;
import com.collegecontest.config.JwtAuthenticationFilter;
import com.collegecontest.config.SecurityConfig;
import com.collegecontest.hint.controller.HintController;
import com.collegecontest.hint.service.HintService;
import com.collegecontest.model.SystemConfig;
import com.collegecontest.model.User;
import com.collegecontest.repository.SystemConfigRepository;
import com.collegecontest.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class SystemConfigServiceTest {

    @Mock
    private SystemConfigRepository systemConfigRepository;
    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private SystemConfigService systemConfigService;

    @Test
    void updateConfig_rejectsOutOfBoundsSandboxLimit() {
        assertThrows(ResponseStatusException.class, () ->
                systemConfigService.updateConfig(Map.of("sandboxCpuLimitPercent", 500), "admin@knightzone.dev"));

        assertThrows(ResponseStatusException.class, () ->
                systemConfigService.updateConfig(Map.of("sandboxTimeoutSeconds", -1), "admin@knightzone.dev"));
    }

    @Test
    void updateConfig_persistsValidValues() {
        when(systemConfigRepository.save(any(SystemConfig.class))).thenAnswer(inv -> inv.getArgument(0));
        when(systemConfigRepository.findAll()).thenReturn(List.of(
                new SystemConfig("maintenanceMode", "true", "admin@knightzone.dev", null),
                new SystemConfig("sandboxCpuLimitPercent", "60", "admin@knightzone.dev", null)
        ));

        Map<String, Object> merged = systemConfigService.updateConfig(
                Map.of("maintenanceMode", true, "sandboxCpuLimitPercent", 60),
                "admin@knightzone.dev");

        assertEquals(true, merged.get("maintenanceMode"));
        assertEquals(60, merged.get("sandboxCpuLimitPercent"));
    }
}

@WebMvcTest(controllers = HintController.class)
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
class HintControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private HintService hintService;
    @MockBean
    private UserRepository userRepository;
    @MockBean
    private SystemConfigService systemConfigService;
    @MockBean
    private JwtService jwtService;
    @MockBean
    private CustomUserDetailsService customUserDetailsService;
    @MockBean
    private CorsOriginProperties corsOriginProperties;

    @BeforeEach
    void setUp() {
        when(corsOriginProperties.asList()).thenReturn(List.of("http://localhost:3000"));
        when(systemConfigService.isAiHintsEnabled()).thenReturn(true);
        when(systemConfigService.isMaintenanceMode()).thenReturn(false);
    }

    @Test
    void studentCanAccessOwnHints_butBlockedFromOtherUsersHints() throws Exception {
        User student = new User();
        student.setId(7L);
        student.setEmail("student@example.com");
        when(userRepository.findByEmail("student@example.com")).thenReturn(Optional.of(student));
        when(hintService.getAvailableHints(7L, 100L)).thenReturn(List.of());

        mockMvc.perform(get("/hints/problem/100")
                        .param("userId", "7")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/hints/problem/100")
                        .param("userId", "99")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void disabledAiHintsBlocksStudentsWithForbidden() throws Exception {
        when(systemConfigService.isAiHintsEnabled()).thenReturn(false);

        mockMvc.perform(get("/hints/problem/100")
                        .param("userId", "7")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());
    }
}
