package com.example.gather.recommend.service;

import com.example.gather.recommend.dto.*;
import com.example.gather.recommend.kakao.KakaoLocalClient;
import com.example.gather.recommend.model.GeoPoint;
import com.example.gather.recommend.station.Station;
import com.example.gather.recommend.station.StationPicker;
import com.example.gather.recommend.travel.TravelDataProvider;
import com.example.gather.recommend.travel.TravelMetrics;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

@Slf4j
@Service
public class AutoRegionRecommendService {

    private static final int MAX_RADIUS = 20_000;
    private final KakaoLocalClient kakaoLocalClient;
    private final TravelDataProvider travelDataProvider;
    private final RegionRecommendService regionRecommendService;
    private final int defaultMaxCandidates;
    private final int initialRadius;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);

    public AutoRegionRecommendService(KakaoLocalClient kakaoLocalClient,
                                      TravelDataProvider travelDataProvider,
                                      RegionRecommendService regionRecommendService,
                                      @Value("${gather.candidate.max}") int defaultMaxCandidates,
                                      @Value("${gather.candidate.initial-radius}") int initialRadius) {
        this.kakaoLocalClient = kakaoLocalClient;
        this.travelDataProvider = travelDataProvider;
        this.regionRecommendService = regionRecommendService;
        this.defaultMaxCandidates = defaultMaxCandidates;
        this.initialRadius = initialRadius;
    }

    @PreDestroy
    void shutDown() {
        pool.shutdown();
    }

    public AutoRecommendResponse recommend(AutoRecommendRequest request) {

        // 출발지 좌표 확보
        Map<String, GeoPoint> origins = new LinkedHashMap<>();

        for(AutoParticipant participant : request.participants()) {
            if(origins.put(participant.participantId(), resolveOrigin(participant)) != null) {
                throw new IllegalArgumentException("participantId가 중복되었습니다: " + participant.participantId());
            }
        }

        // 중간 지점 계산
        GeoPoint center = GeoPoint.centroid(new ArrayList<>(origins.values()));

        // 중간 지점 근처 주요 역 확보
        int max = request.maxCandidates() == null ? defaultMaxCandidates : request.maxCandidates();
        List<Station> stations = findStations(center, max);

        // 후보 역 x 참여자 이동 데이터 수집
        List<CandidateRegion> candidates = new ArrayList<>();
        List<CandidateStation> used = new ArrayList<>();
        String lastError = null;

        for(Station station : stations) {
            List<CompletableFuture<TravelLeg>> futures = new ArrayList<>();

            for(AutoParticipant participant : request.participants()) {
                GeoPoint from = origins.get(participant.participantId());
                futures.add(CompletableFuture.supplyAsync(() -> {
                    TravelMetrics metrics = travelDataProvider.fetch(from, station.geoPoint());
                    return new TravelLeg(participant.participantId(), metrics.minutes(), metrics.transfers(), metrics.cost());
                }, pool));
            }

            try {
                List<TravelLeg> legs = futures.stream().map(CompletableFuture::join).toList();
                candidates.add(new CandidateRegion(station.name(), legs));
                used.add(new CandidateStation(station.name(), station.geoPoint().lat(), station.geoPoint().lng(), station.lineCount()));
            } catch(CompletionException e) {
                if(e.getCause() instanceof RuntimeException error) { // 쿼터 소진
                    throw error;
                }
                lastError = e.getCause() == null ? "unknown" : e.getCause().getMessage();
                log.warn("후보 '{}' 제외: {}", station.name(), lastError);
            }
        }
        if(candidates.isEmpty()) {
            throw new RuntimeException("후보 역의 이동 데이터를 가져오지 못했습니다.");
        }

        // TOPSIS 계산
        List<ParticipantPreference> preferences = request.participants().stream()
                .map(p -> new ParticipantPreference(p.participantId(),
                        p.timeImportance(), p.transferImportance(), p.costImportance()))
                .toList();
        RecommendResponse result = regionRecommendService.recommend(new RecommendRequest(preferences, candidates, request.fairness()));

        return new AutoRecommendResponse(center, used, result);
    }

    private GeoPoint resolveOrigin(AutoParticipant participant) {
        if(participant.lat() != null && participant.lng() != null) {
            return new GeoPoint(participant.lat(), participant.lng());
        }
        if(participant.origin() == null || participant.origin().isBlank()) {
            throw new IllegalArgumentException("출발지 정보가 없습니다.");
        }
        return kakaoLocalClient.geocode(participant.origin())
                .orElseThrow(() -> new IllegalArgumentException("출발지를 찾을 수 없습니다."));
    }

    private List<Station> findStations(GeoPoint center, int max) {

        int radius = initialRadius;
        List<Station> picked;

        while(true) {
            picked = StationPicker.pick(kakaoLocalClient.findStationsNear(center, radius), max);
            if(picked.size() >= max || radius >= MAX_RADIUS) break;
            radius = Math.min(radius * 2, MAX_RADIUS);
        }
        if(picked.isEmpty()) {
            throw new IllegalArgumentException("중간 지점 근처 후보 역을 찾지 못했습니다.");
        }
        return picked;
    }
}
