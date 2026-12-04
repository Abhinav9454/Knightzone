package com.collegecontest.controller;

import com.collegecontest.dto.LeaderboardEntry;
import com.collegecontest.model.Contest;
import com.collegecontest.model.ContestCertificate;
import com.collegecontest.model.ContestParticipant;
import com.collegecontest.model.User;
import com.collegecontest.repository.ContestCertificateRepository;
import com.collegecontest.repository.ContestParticipantRepository;
import com.collegecontest.repository.ContestRepository;
import com.collegecontest.repository.UserRepository;
import com.collegecontest.service.LeaderboardService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/certificates")
public class CertificateController {

    private static final String ISSUER_NAME = "Knightzone Competitive Programming Accreditation Board";
    private static final String HMAC_ALGO = "HmacSHA256";

    private final UserRepository userRepository;
    private final ContestRepository contestRepository;
    private final ContestParticipantRepository participantRepository;
    private final ContestCertificateRepository certificateRepository;
    private final LeaderboardService leaderboardService;

    @Value("${certificate.hmac.secret:${jwt.secret:}}")
    private String hmacSecret;

    public CertificateController(
            UserRepository userRepository,
            ContestRepository contestRepository,
            ContestParticipantRepository participantRepository,
            ContestCertificateRepository certificateRepository,
            LeaderboardService leaderboardService) {
        this.userRepository = userRepository;
        this.contestRepository = contestRepository;
        this.participantRepository = participantRepository;
        this.certificateRepository = certificateRepository;
        this.leaderboardService = leaderboardService;
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equalsIgnoreCase(auth.getName())) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).orElse(null);
    }

    @PostMapping("/generate/{contestId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> generateCertificate(@PathVariable Long contestId) {
        User user = currentUser();
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Authentication required to generate a certificate."));
        }

        Optional<ContestCertificate> existing = certificateRepository.findByUserIdAndContestId(user.getId(), contestId);
        if (existing.isPresent()) {
            return ResponseEntity.ok(toCertificatePayload(existing.get()));
        }

        Contest contest = contestRepository.findById(contestId).orElse(null);
        if (contest == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Contest not found."));
        }
        if ("PROBLEM_SET".equalsIgnoreCase(contest.getMode())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Certificates are only issued for official contests, not practice problem sets."));
        }
        if (contest.getEndTime() != null && contest.getEndTime().isAfter(LocalDateTime.now())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Certificates can only be generated after the contest has ended."));
        }

        Integer resolvedRank = null;
        Double resolvedScore = null;

        List<LeaderboardEntry> entries = leaderboardService.getContestLeaderboard(contestId);
        if (entries != null) {
            for (LeaderboardEntry entry : entries) {
                if (Objects.equals(entry.getUserId(), user.getId())) {
                    resolvedRank = entry.getRank();
                    resolvedScore = (double) entry.getTotalPoints();
                    break;
                }
            }
        }

        if (resolvedRank == null) {
            List<ContestParticipant> participants = participantRepository.findByContestIdOrderByTotalScoreDesc(contestId);
            for (int i = 0; i < participants.size(); i++) {
                ContestParticipant participant = participants.get(i);
                if (Objects.equals(participant.getUserId(), user.getId())) {
                    resolvedRank = i + 1;
                    resolvedScore = participant.getTotalScore() != null ? participant.getTotalScore() : 0.0;
                    break;
                }
            }
        }

        if (resolvedRank == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "No verified participation or leaderboard standing found for this contest."
            ));
        }

        String recipientName = (user.getName() != null && !user.getName().isBlank()) ? user.getName() : user.getUsername();
        String recipientEmail = user.getEmail();
        String uuid = "kz-cert-" + UUID.randomUUID();
        double finalScore = resolvedScore != null ? resolvedScore : 0.0;
        String signatureHash = signPayload(buildSigningPayload(uuid, recipientEmail, contestId, resolvedRank, finalScore));

        ContestCertificate cert = new ContestCertificate();
        cert.setUuid(uuid);
        cert.setUserId(user.getId());
        cert.setContestId(contestId);
        cert.setRecipientName(recipientName != null ? recipientName : recipientEmail);
        cert.setRecipientEmail(recipientEmail);
        cert.setContestTitle(contest.getTitle());
        cert.setParticipantRank(resolvedRank);
        cert.setScore(finalScore);
        cert.setIssueDate(LocalDate.now().toString());
        cert.setSignatureHash(signatureHash);
        cert.setIssuer(ISSUER_NAME);

        ContestCertificate saved = certificateRepository.save(cert);
        return ResponseEntity.ok(toCertificatePayload(saved));
    }

    @GetMapping("/verify/{uuid}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> verifyCertificate(@PathVariable String uuid) {
        Optional<ContestCertificate> certOpt = certificateRepository.findByUuid(uuid);
        if (certOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of(
                    "verified", false,
                    "status", "INVALID",
                    "message", "Certificate with UUID " + uuid + " not found or may be counterfeit."
            ));
        }

        ContestCertificate cert = certOpt.get();
        String expectedSignature = signPayload(buildSigningPayload(
                cert.getUuid(),
                cert.getRecipientEmail(),
                cert.getContestId(),
                cert.getParticipantRank(),
                cert.getScore() != null ? cert.getScore() : 0.0));
        String storedSignature = cert.getSignatureHash() != null ? cert.getSignatureHash() : "";
        boolean signatureValid = MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                storedSignature.getBytes(StandardCharsets.UTF_8));
        if (!signatureValid) {
            return ResponseEntity.status(404).body(Map.of(
                    "verified", false,
                    "status", "TAMPERED",
                    "message", "Certificate signature validation failed."
            ));
        }

        Map<String, Object> resp = toCertificatePayload(cert);
        resp.put("status", "AUTHENTIC");
        resp.put("verifiedAt", Instant.now().toString());
        return ResponseEntity.ok(resp);
    }

    private String buildSigningPayload(String uuid, String email, Long contestId, int rank, double score) {
        return uuid + ":" + email + ":" + contestId + ":" + rank + ":" + score;
    }

    private Map<String, Object> toCertificatePayload(ContestCertificate cert) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("uuid", cert.getUuid());
        map.put("recipientName", cert.getRecipientName());
        map.put("recipientEmail", cert.getRecipientEmail());
        map.put("contestId", cert.getContestId());
        map.put("contestTitle", cert.getContestTitle());
        map.put("rank", cert.getParticipantRank());
        map.put("score", Math.round(cert.getScore()));
        map.put("issueDate", cert.getIssueDate());
        map.put("signatureHash", cert.getSignatureHash());
        map.put("issuer", cert.getIssuer());
        map.put("verified", true);
        return map;
    }

    private String signPayload(String rawToSign) {
        try {
            if (hmacSecret != null && !hmacSecret.isBlank()) {
                Mac mac = Mac.getInstance(HMAC_ALGO);
                mac.init(new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), HMAC_ALGO));
                byte[] hash = mac.doFinal(rawToSign.getBytes(StandardCharsets.UTF_8));
                return HexFormat.of().formatHex(hash);
            }
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToSign.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to sign certificate payload", e);
        }
    }
}
