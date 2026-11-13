package com.example.gather.recommend.kakao;

import com.example.gather.recommend.model.GeoPoint;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

public class KakaoResponseParser {

    public static List<KakaoPlace> parsePlaces(JsonNode root) {
        List<KakaoPlace> result = new ArrayList<>();

        for(JsonNode node : root.path("documents")) {
            String x = node.path("x").asText("");
            String y = node.path("y").asText("");

            if(x.isEmpty() || y.isEmpty()) {
                continue;
            }

            String name = node.hasNonNull("place_name")
                    ? node.get("place_name").asText()
                    : node.path("address_name").asText("");

            result.add(new KakaoPlace(
                    name,
                    new GeoPoint(Double.parseDouble(y), Double.parseDouble(x)), // y=위도, x=경도
                    parseDistance(node.path("distance").asText("")),
                    node.path("address_name").asText("")
            ));
        }
        return result;
    }
    public static boolean isEnd(JsonNode root) {
        return root.path("meta").path("is_end").asBoolean(true);
    }
    private static int parseDistance(String s) {
        try {
            return Integer.parseInt(s);
        } catch(NumberFormatException e) {
            return Integer.MAX_VALUE;
        }
    }
}
