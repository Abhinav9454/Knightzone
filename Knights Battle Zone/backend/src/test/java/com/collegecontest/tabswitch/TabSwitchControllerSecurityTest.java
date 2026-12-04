package com.collegecontest.tabswitch;

import com.collegecontest.config.CorsOriginProperties;
import com.collegecontest.config.JwtAuthenticationFilter;
import com.collegecontest.config.SecurityConfig;
import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.CustomUserDetailsService;
import com.collegecontest.service.JwtService;
import com.collegecontest.tabswitch.controller.TabSwitchController;
import com.collegecontest.tabswitch.service.TabSwitchService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TabSwitchController.class)
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
class TabSwitchControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private TabSwitchService tabSwitchService;

    @MockBean
    private UserRepository userRepository;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private CustomUserDetailsService customUserDetailsService;

    @MockBean
    private CorsOriginProperties corsOriginProperties;

    @BeforeEach
    void setUp() {
        when(corsOriginProperties.asList()).thenReturn(List.of("http://localhost:3000"));
    }

    @Test
    void violationsRequireAdminRole() throws Exception {
        mockMvc.perform(get("/contests/5/violations"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/contests/5/violations")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/proctoring/contest/5/violations")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());

        when(tabSwitchService.getContestViolations(5L)).thenReturn(List.of());
        mockMvc.perform(get("/proctoring/contest/5/violations")
                        .with(user("admin@knightzone.dev").roles("ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void tabSwitchCountRequiresAuth() throws Exception {
        mockMvc.perform(get("/contests/5/tab-switch-count"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logProctoringEventIgnoresSpoofedUserIdAndUsesAuthenticatedUser() throws Exception {
        User me = new User();
        me.setId(42L);
        me.setEmail("student@example.com");
        when(userRepository.findByEmail("student@example.com")).thenReturn(Optional.of(me));
        when(tabSwitchService.countSwitches(42L, 7L)).thenReturn(1);

        mockMvc.perform(post("/proctoring/events")
                        .with(user("student@example.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "contestId": 7,
                                  "userId": 999
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.strikes").value(1));

        verify(tabSwitchService).logSwitch(42L, 7L);
    }
}
