package com.example.gather.recommend.station;

import com.example.gather.recommend.kakao.KakaoPlace;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class StationPicker {
    private static final Pattern LINE_SUFFIX = Pattern.compile("\\s+(\\S*(호선|선|철도|전철|라인|Line)|KTX|SRT|ITX\\S*|GTX\\S*|AREX)$");

    // 앞이 '역'으로 끝날 때만 자르기(강남역 2호선 -> 강남역)
    public static String baseName(String placeName) {
        String name = placeName.trim();
        Matcher matcher = LINE_SUFFIX.matcher(name);

        if(matcher.find()) {
            String head = name.substring(0, matcher.start());
            if(head.endsWith("역")) return head;
        }
        return name;
    }

    private record Agg(KakaoPlace nearest, int count) {}

    public static List<Station> pick(List<KakaoPlace> places, int max) {
        Map<String, Agg> byStation = new LinkedHashMap<>();

        for(KakaoPlace place : places) {
            byStation.merge(baseName(place.name()), new Agg(place, 1), ((agg, agg2) ->
                    new Agg(agg.nearest().distance() <= agg2.nearest().distance() ? agg.nearest : agg2.nearest(),
                            agg.count() + agg2.count())));
        }
        return byStation.entrySet().stream()
                .map(e -> new Station(e.getKey(), e.getValue().nearest().point(),
                        e.getValue().nearest().distance(),
                        e.getValue().count))
                .sorted(Comparator.comparingInt(Station::lineCount).reversed()
                        .thenComparingInt(Station::distanceMeters))
                .limit(max)
                .toList();
    }
}
