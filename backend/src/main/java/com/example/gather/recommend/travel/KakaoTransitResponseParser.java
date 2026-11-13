package com.example.gather.recommend.travel;

import tools.jackson.databind.JsonNode;

import java.util.Optional;

public class KakaoTransitResponseParser {

    public static Optional<TravelMetrics> parse(JsonNode root) {
        String status = root.path("status").asText("");

        if("EQUAL_POINTS".equals(status)) {
            return Optional.empty();
        }
        if(!"OK".equals(status)) {
            throw new RuntimeException("카카오 대중교통 경로를 찾지 못했습니다.");
        }

        TravelMetrics best = null;
        for(JsonNode route : root.path("routes")) {
            JsonNode properties = route.path("properties");
            if(!properties.hasNonNull("totalTime")) {
                continue;
            }

            TravelMetrics min = new TravelMetrics(properties.get("totalTime").asDouble() / 60.0,
                    properties.path("transfers").asDouble(0),
                    fare(properties.path("fare")));

            if(best == null
                    || min.minutes() < best.minutes()
                    || (min.minutes() == best.minutes() && min.transfers() < best.transfers())) {
                best = min;
            }
        }
        if(best == null) {
            throw new RuntimeException("카카오 대중교통 응답에 유효한 경로가 없습니다.");
        }

        return Optional.of(best);
    }
    private static double fare(JsonNode fare) {

        if(fare.hasNonNull("value")) {
            return fare.get("value").asDouble();
        }
        if(fare.hasNonNull("min")) {
            return fare.get("min").asDouble();
        }

        return 0;
    }
}
