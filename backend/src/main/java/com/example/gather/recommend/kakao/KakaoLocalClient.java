package com.example.gather.recommend.kakao;

import com.example.gather.recommend.model.GeoPoint;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

import java.util.*;

@Component
public class KakaoLocalClient {
    private static final int MAX_PAGES = 3; // 최대 45건(15 * 3)
    private final RestClient client;

    public KakaoLocalClient(@Qualifier("kakaoRestClient") RestClient client) {
        this.client = client;
    }

    /**
     * 주소 또는 장소명을 좌표로 변환
     */
    public Optional<GeoPoint> geocode(String query) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("query", query);
        p.put("size", 1);

        List<KakaoPlace> byAddress = KakaoResponseParser.parsePlaces(get("/v2/local/search/address.json", p));
        if(!byAddress.isEmpty()) {
            return Optional.of(byAddress.get(0).point());
        }

        List<KakaoPlace> byKeyword = KakaoResponseParser.parsePlaces(get("/v2/local/search/keyword.json", p));
        return byKeyword.isEmpty() ? Optional.empty() : Optional.of(byKeyword.get(0).point());
    }

    /**
     * center 반경 radius(최대 20000) 이내 지하철역(SW8)을 가까운 순, 노선별로 반환
     */
    public List<KakaoPlace> findStationsNear(GeoPoint center, int radius) {
        List<KakaoPlace> all = new ArrayList<>();

        for(int page = 1; page <= MAX_PAGES; page++) {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("category_group_code", "SW8");
            p.put("x", center.lng());
            p.put("y", center.lat());
            p.put("radius", Math.min(radius, 20_000));
            p.put("sort", "distance");
            p.put("size", 15);
            p.put("page", page);

            JsonNode root = get("/v2/local/search/category.json", p);
            all.addAll(KakaoResponseParser.parsePlaces(root));

            if(KakaoResponseParser.isEnd(root)) {
                break;
            }
        }
        return all;
    }

    private JsonNode get(String path, Map<String, Object> params) {
        try {
            JsonNode body = client.get()
                    .uri(b -> {
                        b.path(path);
                        params.keySet().forEach(k -> b.queryParam(k, "{" + k + "}"));
                        return b.build(params);
                    })
                    .retrieve()
                    .body(JsonNode.class);

            if(body == null) {
                throw new RuntimeException("카카오 API 응답이 비어 있습니다.");
            }

            return body;

        } catch(RestClientResponseException e) {
            throw new RuntimeException(
                    "카카오 API 호출 실패 " +
                            e.getStatusCode().value() +
                            " / 응답: " + e.getResponseBodyAsString()
            );
        } catch(RestClientException e) {
            throw new RuntimeException("카카오 API 호출 실패 " + e.getClass().getSimpleName());
        }
    }
}
