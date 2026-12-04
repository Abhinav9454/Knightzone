package com.collegecontest.controllers.placement;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.models.placement.Notification;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.services.placement.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/placement/notifications", "/notifications"})
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService notificationService;
    private final UserRepository userRepository;

    @GetMapping
    public List<Notification> list(@RequestParam(required = false) Long userId) {
        Long targetUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        return notificationService.getForUser(targetUserId);
    }

    @GetMapping("/unread-count")
    public long unreadCount(@RequestParam(required = false) Long userId) {
        Long targetUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        return notificationService.getUnreadCount(targetUserId);
    }

    @PostMapping({"/mark-read", "/read"})
    public Map<String, Object> markRead(
            @RequestParam(required = false) Long notificationId,
            @RequestParam(required = false) Long userId) {
        Long targetUserId = SecurityUtils.resolveSelfOrAdminUserId(userId, userRepository);
        notificationService.markAsRead(targetUserId, notificationId);
        return Map.of("status", "success", "message", "Notifications marked as read");
    }
}
