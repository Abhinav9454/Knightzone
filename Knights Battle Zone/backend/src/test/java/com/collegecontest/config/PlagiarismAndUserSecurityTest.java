package com.collegecontest.config;

import com.collegecontest.controller.UserController;
import com.collegecontest.duel.service.DuelService;
import com.collegecontest.plagiarism.controller.PlagiarismController;
import com.collegecontest.plagiarism.repository.PlagiarismFlagRepository;
import com.collegecontest.plagiarism.service.SimilarityCheckerService;
import com.collegecontest.repository.SubmissionRepository;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.CustomUserDetailsService;
import com.collegecontest.service.JwtService;
import com.collegecontest.service.UserPublicIdService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {PlagiarismController.class, UserController.class})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
class PlagiarismAndUserSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private SimilarityCheckerService similarityCheckerService;

    @MockBean
    private PlagiarismFlagRepository plagiarismFlagRepository;

    @MockBean
    private SubmissionRepository submissionRepository;

    @MockBean
    private UserRepository userRepository;

    @MockBean
    private DuelService duelService;

    @MockBean
    private PasswordEncoder passwordEncoder;

    @MockBean
    private UserPublicIdService userPublicIdService;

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
    void nonAdminCannotAccessPlagiarismComparisonOrResolve() throws Exception {
        mockMvc.perform(get("/plagiarism/comparison/1")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/plagiarism/resolve/1")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void nonAdminCannotDumpAllUsers() throws Exception {
        mockMvc.perform(get("/users")
                        .with(user("student@example.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanAccessPlagiarismFlagsAndUsersList() throws Exception {
        when(similarityCheckerService.getPendingFlags()).thenReturn(List.of());
        when(userRepository.findAll(any(Pageable.class))).thenReturn(Page.empty());

        mockMvc.perform(get("/admin/plagiarism/flags")
                        .with(user("admin@knightzone.dev").roles("ADMIN")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/users")
                        .with(user("admin@knightzone.dev").roles("ADMIN")))
                .andExpect(status().isOk());
    }
}
