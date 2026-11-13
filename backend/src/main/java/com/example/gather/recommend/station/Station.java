package com.example.gather.recommend.station;

import com.example.gather.recommend.model.GeoPoint;

// 노션별 중복을 합친 후보 역 결과, lineCount가 클수록 환승역
public record Station(String name, GeoPoint geoPoint, int distanceMeters, int lineCount) {}
