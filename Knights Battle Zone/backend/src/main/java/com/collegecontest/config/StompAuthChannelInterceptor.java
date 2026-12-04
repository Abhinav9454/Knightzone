package com.collegecontest.config;

import com.collegecontest.club.model.Club;
import com.collegecontest.club.model.ClubVisibility;
import com.collegecontest.club.repository.ClubMemberRepository;
import com.collegecontest.club.repository.ClubRepository;
import com.collegecontest.livechat.model.LiveChatConversation;
import com.collegecontest.livechat.repository.LiveChatConversationRepository;
import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.CustomUserDetailsService;
import com.collegecontest.service.JwtService;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Authenticates STOMP CONNECT frames via JWT and enforces destination authorization on SUBSCRIBE/SEND.
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final Pattern CLUB_TOPIC_PATTERN = Pattern.compile("^/topic/clubs/(\\d+)/(chat|updates)$");
    private static final Pattern LIVE_CHAT_TOPIC_PATTERN = Pattern.compile("^/topic/live-chat/(\\d+)$");
    private static final Pattern USER_MATCH_TOPIC_PATTERN = Pattern.compile("^/topic/user/(\\d+)/match$");
    private static final Pattern USER_SUBMISSION_TOPIC_PATTERN = Pattern.compile("^/topic/submissions/user/(\\d+)$");

    private final JwtService jwtService;
    private final CustomUserDetailsService customUserDetailsService;
    private final UserRepository userRepository;
    private final ClubRepository clubRepository;
    private final ClubMemberRepository clubMemberRepository;
    private final LiveChatConversationRepository liveChatConversationRepository;

    public StompAuthChannelInterceptor(
            JwtService jwtService,
            CustomUserDetailsService customUserDetailsService,
            UserRepository userRepository,
            ClubRepository clubRepository,
            ClubMemberRepository clubMemberRepository,
            LiveChatConversationRepository liveChatConversationRepository) {
        this.jwtService = jwtService;
        this.customUserDetailsService = customUserDetailsService;
        this.userRepository = userRepository;
        this.clubRepository = clubRepository;
        this.clubMemberRepository = clubMemberRepository;
        this.liveChatConversationRepository = liveChatConversationRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        if (StompCommand.CONNECT.equals(command)) {
            authenticateConnect(accessor);
        } else if (StompCommand.SUBSCRIBE.equals(command)) {
            Authentication auth = requireAuthenticatedUser(accessor);
            authorizeSubscription(auth, accessor.getDestination());
        } else if (StompCommand.SEND.equals(command)) {
            requireAuthenticatedUser(accessor);
        }

        return message;
    }

    private void authenticateConnect(StompHeaderAccessor accessor) {
        String rawHeader = firstNativeHeader(accessor, "Authorization");
        if (rawHeader == null) {
            rawHeader = firstNativeHeader(accessor, "authorization");
        }
        if (rawHeader == null || !rawHeader.startsWith("Bearer ")) {
            throw new AccessDeniedException("WebSocket authentication token is required");
        }

        String jwt = rawHeader.substring(7).trim();
        if (jwt.isEmpty() || "null".equalsIgnoreCase(jwt)) {
            throw new AccessDeniedException("Invalid WebSocket authentication token");
        }

        String email = jwtService.extractEmail(jwt);
        if (email == null || !jwtService.isTokenValid(jwt, email)) {
            throw new AccessDeniedException("Expired or invalid WebSocket authentication token");
        }

        UserDetails userDetails = customUserDetailsService.loadUserByUsername(email);
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                userDetails,
                null,
                userDetails.getAuthorities());
        accessor.setUser(auth);
    }

    private Authentication requireAuthenticatedUser(StompHeaderAccessor accessor) {
        if (accessor.getUser() instanceof Authentication auth && auth.isAuthenticated()) {
            return auth;
        }
        throw new AccessDeniedException("Authenticated WebSocket session required");
    }

    private void authorizeSubscription(Authentication auth, String destination) {
        if (destination == null || destination.isBlank()) {
            throw new AccessDeniedException("Subscription destination is required");
        }
        if (destination.startsWith("/user/") || "/topic/leaderboard/updates".equals(destination)) {
            return;
        }
        boolean isAdmin = hasRole(auth, "ROLE_ADMIN");
        if ("/topic/live-chat/queue".equals(destination)) {
            if (!isAdmin) {
                throw new AccessDeniedException("Admin role required for support queue topic");
            }
            return;
        }

        Matcher liveChatMatcher = LIVE_CHAT_TOPIC_PATTERN.matcher(destination);
        if (liveChatMatcher.matches()) {
            if (isAdmin) {
                return;
            }
            Long conversationId = Long.valueOf(liveChatMatcher.group(1));
            User currentUser = findUserOrThrow(auth.getName());
            LiveChatConversation conv = liveChatConversationRepository.findById(conversationId)
                    .orElseThrow(() -> new AccessDeniedException("Conversation not found"));
            boolean isRequester = conv.getRequester() != null && conv.getRequester().getId().equals(currentUser.getId());
            boolean isAgent = conv.getAssignedAgent() != null && conv.getAssignedAgent().getId().equals(currentUser.getId());
            if (!isRequester && !isAgent) {
                throw new AccessDeniedException("Not authorized to subscribe to this conversation");
            }
            return;
        }

        Matcher clubMatcher = CLUB_TOPIC_PATTERN.matcher(destination);
        if (clubMatcher.matches()) {
            if (isAdmin) {
                return;
            }
            Long clubId = Long.valueOf(clubMatcher.group(1));
            Club club = clubRepository.findById(clubId)
                    .orElseThrow(() -> new AccessDeniedException("Club not found"));
            if (club.getVisibility() == ClubVisibility.PUBLIC) {
                return;
            }
            User currentUser = findUserOrThrow(auth.getName());
            boolean isOwner = club.getOwner() != null && club.getOwner().getId().equals(currentUser.getId());
            boolean isMember = clubMemberRepository.findByClubIdAndUserId(clubId, currentUser.getId()).isPresent();
            if (!isOwner && !isMember) {
                throw new AccessDeniedException("Private club membership required");
            }
            return;
        }

        Long targetUserId = extractUserTopicTarget(destination);
        if (targetUserId != null) {
            if (isAdmin) {
                return;
            }
            User currentUser = findUserOrThrow(auth.getName());
            if (!currentUser.getId().equals(targetUserId)) {
                throw new AccessDeniedException("Cannot subscribe to another user's private topic");
            }
            return;
        }

        throw new AccessDeniedException("Subscription destination not permitted");
    }

    private Long extractUserTopicTarget(String destination) {
        Matcher matchTopic = USER_MATCH_TOPIC_PATTERN.matcher(destination);
        if (matchTopic.matches()) {
            return Long.valueOf(matchTopic.group(1));
        }
        Matcher submissionTopic = USER_SUBMISSION_TOPIC_PATTERN.matcher(destination);
        if (submissionTopic.matches()) {
            return Long.valueOf(submissionTopic.group(1));
        }
        return null;
    }

    private User findUserOrThrow(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new AccessDeniedException("Authenticated user record not found"));
    }

    private boolean hasRole(Authentication auth, String roleName) {
        for (GrantedAuthority authority : auth.getAuthorities()) {
            if (roleName.equals(authority.getAuthority())) {
                return true;
            }
        }
        return false;
    }

    private String firstNativeHeader(StompHeaderAccessor accessor, String headerName) {
        List<String> values = accessor.getNativeHeader(headerName);
        return (values != null && !values.isEmpty()) ? values.get(0) : null;
    }
}
