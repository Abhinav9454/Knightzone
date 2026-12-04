package com.collegecontest.service;

import com.collegecontest.config.SecurityUtils;
import com.collegecontest.dto.AnswerDTO;
import com.collegecontest.dto.QuizAttemptDTO;
import com.collegecontest.model.Answer;
import com.collegecontest.model.Option;
import com.collegecontest.model.Question;
import com.collegecontest.model.Quiz;
import com.collegecontest.model.QuizAttempt;
import com.collegecontest.model.User;
import com.collegecontest.repository.AnswerRepository;
import com.collegecontest.repository.OptionRepository;
import com.collegecontest.repository.QuestionRepository;
import com.collegecontest.repository.QuizAttemptRepository;
import com.collegecontest.repository.QuizRepository;
import com.collegecontest.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class QuizAttemptService {

    @Autowired
    private QuizAttemptRepository quizAttemptRepository;

    @Autowired
    private QuizRepository quizRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private OptionRepository optionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AnswerRepository answerRepository;

    @Transactional
    public QuizAttemptDTO submitAttempt(QuizAttemptDTO dto, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        Quiz quiz = quizRepository.findById(dto.getQuizId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Quiz not found"));

        if (Boolean.FALSE.equals(quiz.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quiz is not active");
        }
        LocalDateTime now = LocalDateTime.now();
        if (quiz.getStartTime() != null && now.isBefore(quiz.getStartTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quiz has not started yet");
        }
        if (quiz.getEndTime() != null && now.isAfter(quiz.getEndTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quiz has already ended");
        }

        // If user already attempted, reuse/update existing attempt; otherwise create new
        QuizAttempt attempt = quizAttemptRepository.findByUserIdAndQuizId(user.getId(), quiz.getId())
                .orElseGet(() -> {
                    QuizAttempt newAttempt = new QuizAttempt();
                    newAttempt.setUser(user);
                    newAttempt.setQuiz(quiz);
                    return newAttempt;
                });

        attempt.setSubmittedAt(now);
        attempt.setScore(0);
        attempt.setTotalPoints(0);

        if (attempt.getId() != null) {
            answerRepository.deleteByQuizAttemptId(attempt.getId());
        }

        try {
            attempt = quizAttemptRepository.save(attempt);
        } catch (DataIntegrityViolationException dataIntegrityViolationException) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Unable to save quiz attempt");
        }

        int totalScore = 0;
        int totalPoints = 0;
        List<Answer> savedAnswers = new ArrayList<>();
        java.util.Set<Long> seenQuestionIds = new java.util.HashSet<>();

        if (dto.getAnswers() != null && !dto.getAnswers().isEmpty()) {
            for (AnswerDTO aDto : dto.getAnswers()) {
                if (!seenQuestionIds.add(aDto.getQuestionId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate answer for questionId=" + aDto.getQuestionId());
                }
                Question question = questionRepository.findById(aDto.getQuestionId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Question not found"));

                if (question.getQuiz() == null || !quiz.getId().equals(question.getQuiz().getId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Question does not belong to this quiz");
                }

                Answer answer = new Answer();
                answer.setQuizAttempt(attempt);
                answer.setQuestion(question);

                totalPoints += question.getPoints() != null ? question.getPoints() : 0;

                if (aDto.getSelectedOption() != null) {
                    Option option = optionRepository.findById(aDto.getSelectedOption())
                            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Option not found"));

                    if (option.getQuestion() == null || !question.getId().equals(option.getQuestion().getId())) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Option does not belong to this question");
                    }

                    answer.setSelectedOption(option);
                    boolean isCorrect = Boolean.TRUE.equals(option.getIsCorrect());
                    answer.setIsCorrect(isCorrect);

                    if (isCorrect) {
                        totalScore += question.getPoints() != null ? question.getPoints() : 0;
                    }
                } else {
                    answer.setIsCorrect(false);
                }

                savedAnswers.add(answer);
            }
        }

        attempt.setScore(totalScore);
        attempt.setTotalPoints(totalPoints);

        QuizAttempt savedAttempt = quizAttemptRepository.save(attempt);
        answerRepository.saveAll(savedAnswers);

        return convertToDTO(savedAttempt, savedAnswers);
    }

    @Transactional(readOnly = true)
    public QuizAttemptDTO getAttemptById(Long id, String requesterEmail) {
        QuizAttempt attempt = quizAttemptRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Quiz attempt not found"));
        boolean isOwner = attempt.getUser() != null
                && attempt.getUser().getEmail() != null
                && attempt.getUser().getEmail().equalsIgnoreCase(requesterEmail);
        if (!isOwner && !SecurityUtils.isCurrentUserAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this quiz attempt");
        }
        attempt.getAnswers().size();
        return convertToDTO(attempt, attempt.getAnswers());
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptDTO> getAttemptsByUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found with email: " + email));

        List<QuizAttempt> attempts = quizAttemptRepository.findByUserId(user.getId());
        return attempts.stream().map(a -> convertToDTO(a, a.getAnswers())).toList();
    }

    private QuizAttemptDTO convertToDTO(QuizAttempt attempt, List<com.collegecontest.model.Answer> answers) {
        QuizAttemptDTO dto = new QuizAttemptDTO();
        dto.setId(attempt.getId());
        dto.setQuizId(attempt.getQuiz().getId());
        dto.setQuizTitle(attempt.getQuiz().getTitle());
        dto.setScore(attempt.getScore());
        dto.setTotalPoints(attempt.getTotalPoints());
        dto.setSubmittedAt(attempt.getSubmittedAt());
        if (answers != null && !answers.isEmpty()) {
            dto.setAnswers(answers.stream().map(a -> {
                com.collegecontest.dto.AnswerDTO ad = new com.collegecontest.dto.AnswerDTO();
                ad.setQuestionId(a.getQuestion().getId());
                ad.setSelectedOption(a.getSelectedOption() != null ? a.getSelectedOption().getId() : null);
                ad.setIsCorrect(Boolean.TRUE.equals(a.getIsCorrect()));
                if (a.getQuestion().getOptions() != null) {
                    a.getQuestion().getOptions().stream()
                            .filter(opt -> Boolean.TRUE.equals(opt.getIsCorrect()))
                            .map(Option::getId)
                            .findFirst()
                            .ifPresent(ad::setCorrectOptionId);
                }
                return ad;
            }).toList());
        }
        return dto;
    }
}
