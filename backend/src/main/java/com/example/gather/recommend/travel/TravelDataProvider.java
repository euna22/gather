package com.example.gather.recommend.travel;

import com.example.gather.recommend.model.GeoPoint;

public interface TravelDataProvider {
    TravelMetrics fetch(GeoPoint from, GeoPoint to);
}
