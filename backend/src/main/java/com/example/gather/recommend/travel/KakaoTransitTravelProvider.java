package com.example.gather.recommend.travel;

import com.example.gather.recommend.model.GeoPoint;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class KakaoTransitTravelProvider implements TravelDataProvider {

    private static final double WALK_METERS_PER_MIN = 70;
    private static final double WALK_ONLY_THRESHOLD_M = 500;

    private static final Duration CACHE_TTL = Duration.ofHours(24);

    private static final String CACHE_KEY_PREFIX = "gather:travel:v1:";
    private final RestClient client;
    private final StringRedisTemplate redisTemplate;

    public KakaoTransitTravelProvider(@Qualifier("kakaoRestClient") RestClient client, StringRedisTemplate redisTemplate) {
        this.client = client;
        this.redisTemplate = redisTemplate;
    }

    @Override
    public TravelMetrics fetch(GeoPoint from, GeoPoint to) {
        double meters = from.distanceMeters(to);
        if(meters < WALK_ONLY_THRESHOLD_M) {
            return walking(meters);
        }

        String key = createCacheKey(from, to);

        TravelMetrics cached = getCached(key);

        if(cached != null) {
            return cached;
        }

        JsonNode response = call(from, to);

        TravelMetrics result = KakaoTransitResponseParser
                .parse(response)
                .orElseGet(() -> walking(meters));

        saveCached(key, result);
        return result;
    }

    /**
     * Redis 캐시 키 생성
     */
    private String createCacheKey(GeoPoint from, GeoPoint to) {

        return CACHE_KEY_PREFIX + String.format(
                Locale.ROOT,
                "%.6f, %.6f > %.6f, %.6f",
                from.lat(), from.lng(),
                to.lat(), to.lng()
        );
    }

    /**
     * Redis에서 조회
     */
    private TravelMetrics getCached(String key) {
        try {
            String value = redisTemplate.opsForValue().get(key);

            if(value == null || value.isBlank()) {
                return null;
            }

            String[] values = value.split("\\|");

            if(values.length != 3) {
                throw new IllegalArgumentException("잘못된 캐시 형식입니다.");
            }

            return new TravelMetrics(
                    Double.parseDouble(values[0]),
                    Double.parseDouble(values[1]),
                    Double.parseDouble(values[2])
            );
        } catch(DataAccessException | IllegalArgumentException e) {
            log.warn("Redis 캐시 조회 실패. 카카오맵 API 호출을 진행합니다.{}", e.getMessage());

            try {
                redisTemplate.delete(key);
            } catch(DataAccessException dataAccessException) {
                log.warn("Redis 캐시 삭제 실패: {}", dataAccessException.getMessage());
            }
            return null;
        }
    }

    /**
     * Redis에 저장
     */
    private void saveCached(String key, TravelMetrics metrics) {
        try {
            String value = metrics.minutes()
                    + "|" + metrics.transfers()
                    + "|" + metrics.cost();

            redisTemplate.opsForValue().set(key, value, CACHE_TTL);

            log.debug("Redis 캐시 저장: {}", key);

        } catch (DataAccessException e) {
            log.warn("Redis 캐시 저장 실패: {}", e.getMessage());
        }
    }

    /**
     * 카카오맵 API 호출
     */
    private JsonNode call(GeoPoint from, GeoPoint to) {
        Map<String, Object> vars = Map.of(
                "sx", from.lng(), "sy", from.lat(),
                "ex", to.lng(), "ey", to.lat());
        try {
            JsonNode body = client.get()
                    .uri(b -> b.path("/v2/routing/publictraffic")
                            .queryParam("start_x", "{sx}")
                            .queryParam("start_y", "{sy}")
                            .queryParam("end_x", "{ex}")
                            .queryParam("end_y", "{ey}")
                            .build(vars))
                    .retrieve()
                    .body(JsonNode.class);

            if(body == null) {
                throw new RuntimeException("카카오 대중교통 응답이 비어 있습니다.");
            }
            return body;
        } catch(RestClientResponseException e) {

            int code = e.getStatusCode().value();

            if(code == 429) {
            throw new RuntimeException("카카오 대중교통 경로 일일 쿼터를 초과했습니다. 내일 다시 시도해 주세요.");
            }
            throw new RuntimeException("카카오 대중교통 호출 실패(HTTP " + code + "): 카카오맵 활성화/앱 쿼터/요청 값을 확인하세요.");
        }
    }
    private static TravelMetrics walking(double meters) {
        return new TravelMetrics(Math.max(1, Math.ceil(meters / WALK_METERS_PER_MIN)), 0, 0);
    }
}
