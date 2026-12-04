package com.collegecontest.service;

import com.collegecontest.dto.ProblemDTO;
import com.collegecontest.model.Problem;
import com.collegecontest.repository.ProblemRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ProblemServiceTest {

    @Mock
    private ProblemRepository problemRepository;

    @InjectMocks
    private ProblemService problemService;

    @Test
    void getProblemById_stripsHiddenTestCasesForNonAdmin() {
        SecurityContextHolder.clearContext();
        Problem p = new Problem();
        p.setId(11L);
        p.setTitle("Prob");
        p.setSampleInput("1 2");
        p.setSampleOutput("3");
        p.setTestCases("secret-hidden-case");
        when(problemRepository.findById(11L)).thenReturn(Optional.of(p));

        ProblemDTO dto = problemService.getProblemById(11L);

        assertNotNull(dto);
        assertEquals(11L, dto.getId());
        assertEquals("Prob", dto.getTitle());
        assertEquals("1 2", dto.getSampleInput());
        assertNull(dto.getTestCases());
    }

    @Test
    void getProblemById_includesTestCasesForAdmin() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("admin@knightzone.dev", "n/a",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
        try {
            Problem p = new Problem();
            p.setId(12L);
            p.setTitle("Admin Prob");
            p.setTestCases("secret-hidden-case");
            when(problemRepository.findById(12L)).thenReturn(Optional.of(p));

            ProblemDTO dto = problemService.getProblemById(12L);

            assertEquals("secret-hidden-case", dto.getTestCases());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
