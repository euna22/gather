package com.example.gather.recommend.service;

import com.example.gather.recommend.dto.*;
import com.example.gather.recommend.repository.MeetingRecommendRepository;
import com.example.gather.recommend.repository.MeetingRecommendRepository.MemberRow;
import com.example.gather.recommend.repository.MeetingRecommendRepository.NewCandidate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class MeetingRecommendService {

    private static final int MAX_PARTICIPANTS = 6;

    private final MeetingRecommendRepository meetingRecommendRepository;
    private final AutoRegionRecommendService autoRegionRecommendService;

    public MeetingRecommendService(MeetingRecommendRepository meetingRecommendRepository,
                                   AutoRegionRecommendService autoRegionRecommendService) {
        this.meetingRecommendRepository = meetingRecommendRepository;
        this.autoRegionRecommendService = autoRegionRecommendService;
    }

    public MeetingRecommendResponse recommend(long meetingId, RecommendOptions options) {

        if(!meetingRecommendRepository.meetingExists(meetingId)) {
            throw new IllegalArgumentException("모임을 찾을 수 없습니다: " + meetingId);
        }

        Map<Long, MemberRow> members = new LinkedHashMap<>();
        for (MemberRow m : meetingRecommendRepository.findMembers(meetingId)) {
            members.putIfAbsent(m.meetingMemberId(), m);
        }

        if(members.isEmpty()) {
            throw new IllegalArgumentException("추천할 참여자가 없습니다.");
        }
        if(members.size() > MAX_PARTICIPANTS) {
            throw new IllegalArgumentException("한 번에 추천할 수 있는 최대 인원은 " + MAX_PARTICIPANTS + "명입니다.");
        }

        List<String> noDeparture = members.values().stream()
                .filter(m -> m.latitude() == null || m.longitude() == null)
                .map(MeetingRecommendService::label)
                .toList();

        if(!noDeparture.isEmpty()) {
            throw new IllegalArgumentException("출발지가 등록되지 않은 참여자가 있습니다.");
        }

        List<String> warnings = new ArrayList<>();
        List<AutoParticipant> participants = new ArrayList<>();
        for(MemberRow m : members.values()) {
            boolean hasPref = m.timeWeight() != null && m.transferWeight() != null && m.costWeight() != null;
            if(!hasPref) {
                warnings.add(label(m) + "님의 이동 선호도가 없어 시간·환승·비용을 동일하게 반영했습니다.");
            }
            String participantId = m.userId() != null
                    ? "user-" + m.userId()
                    : "guest-" + m.meetingMemberId();

            participants.add(new AutoParticipant(
                    participantId,
                    m.departureName(),
                    m.latitude(), m.longitude(),
                    hasPref ? m.timeWeight() : 0,
                    hasPref ? m.transferWeight() : 0,
                    hasPref ? m.costWeight() : 0));
        }

        AutoRecommendResponse result = autoRegionRecommendService.recommend(new AutoRecommendRequest(
                participants,
                options == null ? null : options.fairness(),
                options == null ? null : options.maxCandidates()));

        Map<String, CandidateStation> coords = result.candidates().stream()
                .collect(Collectors.toMap(CandidateStation::regionName, Function.identity(), (a, b) -> a));

        List<RankedCandidate> ranking = new ArrayList<>();
        List<NewCandidate> toSave = new ArrayList<>();
        for(RankedRegion r : result.recommendation().ranking()) {
            CandidateStation c = coords.get(r.regionName());
            ranking.add(new RankedCandidate(r.rank(), r.regionName(), c.lat(), c.lng(), r.score(),
                    r.avgMinutes(), r.maxMinutes(), r.avgTransfers(), r.avgCost()));
            toSave.add(new NewCandidate(r.regionName(), c.lat(), c.lng(), r.rank()));
        }
        meetingRecommendRepository.replaceRecommendations(meetingId, toSave);

        List<ParticipantInfo> used = members.values().stream()
                .map(m -> new ParticipantInfo(
                        m.meetingMemberId(),
                        m.userId(),
                        m.name(),
                        m.departureName()
                ))
                .toList();
        return new MeetingRecommendResponse(meetingId, result.center(), result.recommendation().weights(),
                used, ranking, warnings);
    }

    /**
     * 저장된 후보 조회
     */
    public List<SavedCandidate> getCandidates(long meetingId) {
        if (!meetingRecommendRepository.meetingExists(meetingId)) {
            throw new IllegalArgumentException("모임을 찾을 수 없습니다: " + meetingId);
        }
        return meetingRecommendRepository.findCandidates(meetingId);
    }

    private static String label(MemberRow m) {
        return (m.name() == null || m.name().isBlank()) ? "user#" + m.userId() : m.name();
    }
}
