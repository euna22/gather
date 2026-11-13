package com.example.gather.recommend.kakao;

import com.example.gather.recommend.model.GeoPoint;

/**
 * 카카오 API 검색 결과 1건
 */
public record KakaoPlace(
        String name,
        GeoPoint point,
        int distance, // 중심점으로부터의 거리(m)
        String address
) {}
