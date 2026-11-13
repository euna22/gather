package com.example.gather.recommend.dto;

import com.example.gather.recommend.model.GeoPoint;

import java.util.List;

public record MeetingRecommendResponse(
        long meetingId,
        GeoPoint center,
        GroupWeights weights,
        List<ParticipantInfo> participants,   // 이번 계산에 실제로 포함된 참여자
        List<RankedCandidate> ranking,        // candidate_regions에 저장된 것과 같은 순위
        List<String> warnings                 // 예: 선호도 미등록으로 균등 가중치를 쓴 참여자
) {}
