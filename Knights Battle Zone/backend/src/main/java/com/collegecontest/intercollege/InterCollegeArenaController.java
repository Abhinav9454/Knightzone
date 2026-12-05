package com.collegecontest.intercollege;

import com.collegecontest.intercollege.dto.CollegeRankingDTO;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/inter-college")
public class InterCollegeArenaController {

    private final InterCollegeArenaService service;
    private final CollegeRepository collegeRepository;
    private final UserCollegeRepository userCollegeRepository;

    public InterCollegeArenaController(
            InterCollegeArenaService service,
            CollegeRepository collegeRepository,
            UserCollegeRepository userCollegeRepository) {
        this.service = service;
        this.collegeRepository = collegeRepository;
        this.userCollegeRepository = userCollegeRepository;
    }

    @GetMapping("/rankings/current")
    public List<CollegeRankingDTO> getCurrentRankings() {
        List<CollegeRanking> persisted = service.getCurrentMonthRankings();
        if (persisted != null && !persisted.isEmpty()) {
            return persisted.stream()
                    .map(this::toDto)
                    .toList();
        }
        List<Object[]> liveRows = userCollegeRepository.aggregateLiveCollegeRankings();
        List<CollegeRankingDTO> result = new ArrayList<>();
        int rank = 1;
        for (Object[] row : liveRows) {
            String collegeName = row[0] == null ? "Unknown Campus" : row[0].toString();
            double totalPoints = row[1] == null ? 0.0 : ((Number) row[1]).doubleValue();
            int memberCount = row[2] == null ? 0 : ((Number) row[2]).intValue();
            result.add(new CollegeRankingDTO(collegeName, totalPoints, memberCount, 0, rank++));
        }
        return result;
    }

    @GetMapping("/colleges")
    public List<College> getColleges() {
        return collegeRepository.findAll();
    }

    private CollegeRankingDTO toDto(CollegeRanking row) {
        String name = collegeRepository.findById(row.getCollegeId())
                .map(College::getName)
                .orElse("College #" + row.getCollegeId());
        Long memberCount = userCollegeRepository.countMembersByCollege(name);
        return new CollegeRankingDTO(
                name,
                row.getTotalScore() == null ? 0.0 : row.getTotalScore(),
                memberCount == null ? 0 : memberCount.intValue(),
                0,
                row.getRank() == null ? 0 : row.getRank());
    }
}
