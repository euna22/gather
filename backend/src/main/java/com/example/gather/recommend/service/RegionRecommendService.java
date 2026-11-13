package com.example.gather.recommend.service;

import com.example.gather.recommend.dto.*;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class RegionRecommendService {

    private static final double DEFAULT_FAIRNESS = 0.3;

    public RecommendResponse recommend(RecommendRequest request) {
        Set<String> ids = request.participantPreferences().stream()
                .map(ParticipantPreference::participantId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if(ids.size() != request.participantPreferences().size()) {
            throw new IllegalArgumentException("participantId가 중복되었습니다.");
        }
        validateLegs(request.candidates(), ids);

        double fairness = request.fairness() == null ? DEFAULT_FAIRNESS : request.fairness();
        GroupWeights weights = buildGroupWeights(request.participantPreferences(), fairness);

        int m = request.candidates().size();
        double[][] matrix = new double[m][4];
        double[][] stats = new double[m][4];

        for(int i = 0; i < m; i++) {
            List<TravelLeg> legs = request.candidates().get(i).legs();
            double avgT = legs.stream().mapToDouble(TravelLeg::minutes).average().orElse(0);
            double maxT = legs.stream().mapToDouble(TravelLeg::minutes).max().orElse(0);
            double avgTr = legs.stream().mapToDouble(TravelLeg::transfers).average().orElse(0);
            double avgC = legs.stream().mapToDouble(TravelLeg::cost).average().orElse(0);

            matrix[i] = new double[]{avgT, maxT, avgTr, avgC};
            stats[i] = matrix[i];
        }

        double[] w = {weights.avgTime(), weights.maxTime(), weights.avgTransfers(), weights.avgCost()};
        double[] score = TopsisCalculator.closeness(matrix, w);

        List<Integer> order = new ArrayList<>();
        for(int i = 0; i < m; i++) {
            order.add(i);
        }
        order.sort((a, b) -> Double.compare(score[b], score[a]));

        List<RankedRegion> ranking = new ArrayList<>();
        for(int r = 0; r < order.size(); r++) {
            int i = order.get(r);
            ranking.add(new RankedRegion(r + 1, request.candidates().get(i).regionName(),
                    round(score[i]), round(stats[i][0]), round(stats[i][1]),
                    round(stats[i][2]), round(stats[i][3])));
        }
        return new RecommendResponse(weights, ranking);
    }

    private GroupWeights buildGroupWeights(List<ParticipantPreference> preferences, double fairness) {

        double time = 0;
        double transfer = 0;
        double cost = 0;

        for(ParticipantPreference preference : preferences) {
            double sum = preference.timeImportance() + preference.transferImportance() + preference.costImportance();
            if(sum == 0) {
                time += 1.0 / 3;
                transfer += 1.0 / 3;
                cost += 1.0 / 3;
            } else {
                time += preference.timeImportance() / sum;
                transfer += preference.transferImportance() / sum;
                cost += preference.costImportance() / sum;
            }
        }

        int n = preferences.size();
        time /= n;
        transfer /= n;
        cost /= n;

        return new GroupWeights(round(time * (1 - fairness)), round(time * fairness), round(transfer), round(cost));
    }

    private void validateLegs(List<CandidateRegion> candidateRegions, Set<String> ids) {

        for(CandidateRegion candidateRegion : candidateRegions) {
            Set<String> legIds = candidateRegion.legs().stream().map(TravelLeg::participantId).collect(Collectors.toSet());
            if(!legIds.equals(ids) || legIds.size() != candidateRegion.legs().size()) {
                throw new IllegalArgumentException("후보지의 이동 데이터가 참여자 전원과 일치해야 합니다.");
            }
        }
    }

    private static double round(double v) {
        return Math.round(v * 10000d) / 10000d;
    }
}
