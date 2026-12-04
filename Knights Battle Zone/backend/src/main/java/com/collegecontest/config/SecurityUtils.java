package com.collegecontest.config;

import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

/**
 * Helper methods for inspecting the current Spring Security authentication context.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    /**
     * Returns true when the current security context holds an authenticated non-anonymous ADMIN principal.
     */
    public static boolean isCurrentUserAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return false;
        }
        for (GrantedAuthority authority : auth.getAuthorities()) {
            if ("ROLE_ADMIN".equals(authority.getAuthority())) {
                return true;
            }
        }
        return false;
    }

    /**
     * Returns the authenticated user's email/name or throws 401 UNAUTHORIZED.
     */
    public static String requireAuthenticatedEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !auth.isAuthenticated()
                || auth instanceof AnonymousAuthenticationToken
                || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return auth.getName();
    }

    /**
     * Resolves the current authenticated User entity or throws 401 UNAUTHORIZED.
     */
    public static User requireCurrentUser(UserRepository userRepository) {
        String email = requireAuthenticatedEmail();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    /**
     * Allows ADMIN to act on any target userId, while non-admins may only access their own userId.
     */
    public static Long resolveSelfOrAdminUserId(Long requestedUserId, UserRepository userRepository) {
        if (isCurrentUserAdmin() && requestedUserId != null) {
            return requestedUserId;
        }
        User current = requireCurrentUser(userRepository);
        if (requestedUserId != null && !current.getId().equals(requestedUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden");
        }
        return current.getId();
    }
}
