package com.collegecontest.config;

import com.collegecontest.club.model.Club;
import com.collegecontest.club.model.ClubMember;
import com.collegecontest.club.model.ClubVisibility;
import com.collegecontest.club.repository.ClubMemberRepository;
import com.collegecontest.club.repository.ClubRepository;
import com.collegecontest.livechat.repository.LiveChatConversationRepository;
import com.collegecontest.model.User;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.CustomUserDetailsService;
import com.collegecontest.service.JwtService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StompAuthChannelInterceptorTest {

    @Mock
    private JwtService jwtService;
    @Mock
    private CustomUserDetailsService customUserDetailsService;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ClubRepository clubRepository;
    @Mock
    private ClubMemberRepository clubMemberRepository;
    @Mock
    private LiveChatConversationRepository liveChatConversationRepository;
    @Mock
    private MessageChannel channel;

    @InjectMocks
    private StompAuthChannelInterceptor interceptor;

    @Test
    void connectWithoutBearerTokenThrowsAccessDenied() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg, channel));
    }

    @Test
    void connectWithValidJwtAuthenticatesSession() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setNativeHeader("Authorization", "Bearer valid.jwt.token");
        accessor.setLeaveMutable(true);
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        UserDetails details = new org.springframework.security.core.userdetails.User(
                "knight@example.com", "pw", List.of(new SimpleGrantedAuthority("ROLE_USER")));
        when(jwtService.extractEmail("valid.jwt.token")).thenReturn("knight@example.com");
        when(jwtService.isTokenValid("valid.jwt.token", "knight@example.com")).thenReturn(true);
        when(customUserDetailsService.loadUserByUsername("knight@example.com")).thenReturn(details);

        interceptor.preSend(msg, channel);

        assertNotNull(accessor.getUser());
        assertEquals("knight@example.com", accessor.getUser().getName());
    }

    @Test
    void subscribeToQueueRequiresAdmin() {
        StompHeaderAccessor userAcc = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        userAcc.setDestination("/topic/live-chat/queue");
        userAcc.setUser(new UsernamePasswordAuthenticationToken(
                "user@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        Message<byte[]> userMsg = MessageBuilder.createMessage(new byte[0], userAcc.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(userMsg, channel));

        StompHeaderAccessor adminAcc = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        adminAcc.setDestination("/topic/live-chat/queue");
        adminAcc.setUser(new UsernamePasswordAuthenticationToken(
                "admin@knightzone.dev", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
        Message<byte[]> adminMsg = MessageBuilder.createMessage(new byte[0], adminAcc.getMessageHeaders());

        assertDoesNotThrow(() -> interceptor.preSend(adminMsg, channel));
    }

    @Test
    void subscribeToOtherUserSubmissionTopicIsBlocked() {
        User current = new User();
        current.setId(10L);
        current.setEmail("u10@example.com");
        when(userRepository.findByEmailIgnoreCase("u10@example.com")).thenReturn(Optional.of(current));

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/submissions/user/99");
        accessor.setUser(new UsernamePasswordAuthenticationToken(
                "u10@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg, channel));
    }

    @Test
    void subscribeToPrivateClubRequiresMembership() {
        User current = new User();
        current.setId(10L);
        current.setEmail("u10@example.com");

        User owner = new User();
        owner.setId(1L);

        Club privateClub = new Club();
        privateClub.setId(5L);
        privateClub.setVisibility(ClubVisibility.PRIVATE);
        privateClub.setOwner(owner);

        when(clubRepository.findById(5L)).thenReturn(Optional.of(privateClub));
        when(userRepository.findByEmailIgnoreCase("u10@example.com")).thenReturn(Optional.of(current));
        when(clubMemberRepository.findByClubIdAndUserId(5L, 10L)).thenReturn(Optional.empty());

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/clubs/5/chat");
        accessor.setUser(new UsernamePasswordAuthenticationToken(
                "u10@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        Message<byte[]> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg, channel));

        when(clubMemberRepository.findByClubIdAndUserId(5L, 10L)).thenReturn(Optional.of(new ClubMember()));
        assertDoesNotThrow(() -> interceptor.preSend(msg, channel));
    }
}
