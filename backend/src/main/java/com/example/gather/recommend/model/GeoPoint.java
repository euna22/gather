package com.example.gather.recommend.model;

import java.util.List;

public record GeoPoint(double lat, double lng) {

    public static GeoPoint centroid(List<GeoPoint> points) {

        if(points.isEmpty()) {
            throw new IllegalArgumentException("좌표가 없습니다.");
        }

        double lat = 0;
        double lng = 0;

        for(GeoPoint point : points) {
            lat += point.lat;
            lng += point.lng;
        }

        return new GeoPoint(lat / points.size(), lng / points.size());
    }

    public double distanceMeters(GeoPoint point) {
        final double r = 6_371_000;
        double dLat = Math.toRadians(point.lat - lat);
        double dLng = Math.toRadians(point.lng - lng);
        double a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(Math.toRadians(lat)) * Math.cos(Math.toRadians(point.lat)) * Math.pow(Math.sin(dLng / 2), 2);

        return 2 * r * Math.asin(Math.sqrt(a));
    }
}
