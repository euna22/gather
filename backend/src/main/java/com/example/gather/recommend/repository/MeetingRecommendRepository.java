package com.example.gather.recommend.repository;

import com.example.gather.recommend.dto.SavedCandidate;

import java.util.List;

public interface MeetingRecommendRepository {

    /**
     * 모임 참여자 1명의 가장 최근 이동 선호도 및 출발지 조회
     */
    record MemberRow(
            Long meetingMemberId,
            Long userId,
            String name,
            Double timeWeight,
            Double transferWeight,
            Double costWeight,
            String departureName,
            Double latitude,
            Double longitude
    ) {}

    /**
     * 새로 저장알 추천 후보
     */
    record NewCandidate(
            String regionName,
            double lat,
            double lng,
            int rank
    ) {}

    boolean meetingExists(long meetingId);

    List<MemberRow> findMembers(long meetingId);

    /**
     * 이전 추천 후보를 지우고 새 결과로 교체
     */
    void replaceRecommendations(long meetingId, List<NewCandidate> rows);

    /**
     * 추천 순위 -> 사용자 입력 순서 정렬
     */
    List<SavedCandidate> findCandidates(long meetingId);
}
