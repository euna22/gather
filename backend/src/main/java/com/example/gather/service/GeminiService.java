package com.example.gather.service;

import com.example.gather.dto.PlaceUrlAnalysisResponse;
import com.example.gather.entity.InputType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class GeminiService {

    private final ObjectMapper objectMapper;

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.model}")
    private String model;

    private final RestClient restClient = RestClient.create();

    public PlaceUrlAnalysisResponse extractPlaceInfo(String url, String content) {

        String prompt = createPrompt(url, content);

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "responseMimeType", "application/json",
                        "responseSchema", createResponseSchema(),
                        "temperature", 0.1
                )
        );

        JsonNode response = restClient.post()
                .uri(
                        "https://generativelanguage.googleapis.com/" +
                                "v1beta/models/" + model + ":generateContent"
                )
                .header("x-goog-api-key", apiKey)
                .header("Content-Type", "application/json")
                .body(requestBody)
                .retrieve()
                .body(JsonNode.class);

        return parseResponse(url, response);
    }

    private String createPrompt(String url, String content) {

        return """
                너는 Gather라는 모임 장소 추천 서비스의 장소 정보 추출 AI야.

                사용자가 입력한 URL과 해당 페이지에서 추출한 텍스트를 분석하여 장소 정보를 추출해.

                [URL]
                %s

                [페이지에서 추출한 텍스트]
                %s

                [추출할 정보]

                1. name
                - 음식점, 카페, 전시회, 액티비티 등의 장소 이름
                - 장소 이름이 명확하지 않다면 null

                2. regionName
                - 장소가 위치한 지역
                - 예: 서울 성동구 성수동, 서울 마포구 홍대
                - 위치 정보가 없다면 null

                3. category
                - 장소 유형
                - 예: 음식점, 카페, 전시, 액티비티, 술집, 공원
                - 적절한 유형을 알 수 없다면 null

                4. memo
                - 게시물에 나타난 장소의 특징, 추천 이유, 분위기
                - 장소 관련 정보가 없다면 null
                - 너무 길지 않게 한두 문장으로 요약

                [규칙]

                - 콘텐츠에 실제로 존재하는 정보만 추출해.
                - 정보를 임의로 만들어내지 마.
                - 장소가 아닌 콘텐츠라면 모든 필드를 null로 반환해.
                - 콘텐츠에 장소가 여러 개라면 가장 중심적으로 소개된 장소를 추출해.
                - URL만 있고 페이지 텍스트가 없다면 추측하지 마.
                - 위에서 요구한 JSON 구조에 맞게 반환해.
                """.formatted(url, content);
    }

    private Map<String, Object> createResponseSchema() {

        return Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "name", Map.of(
                                "type", "STRING",
                                "nullable", true
                        ),
                        "regionName", Map.of(
                                "type", "STRING",
                                "nullable", true
                        ),
                        "category", Map.of(
                                "type", "STRING",
                                "nullable", true
                        ),
                        "memo", Map.of(
                                "type", "STRING",
                                "nullable", true
                        )
                ),
                "required", List.of(
                        "name",
                        "regionName",
                        "category",
                        "memo"
                )
        );
    }

    private PlaceUrlAnalysisResponse parseResponse(String url, JsonNode response) {

        JsonNode candidates = response.path("candidates");

        if(!candidates.isArray() || candidates.isEmpty()) {
            return emptyResponse(url);
        }

        JsonNode parts = candidates.get(0)
                .path("content")
                .path("parts");

        if(!parts.isArray() || parts.isEmpty()) {
            return emptyResponse(url);
        }

        String jsonText = parts.get(0)
                .path("text")
                .asText();

        try {

            JsonNode result = objectMapper.readTree(jsonText);

            String name = getNullableText(result, "name");
            String regionName = getNullableText(result, "regionName");
            InputType inputType;
            if(name != null && !name.isBlank()) {
                inputType = InputType.PLACE;
            } else if(regionName != null && !regionName.isBlank()) {
                inputType = InputType.REGION;
            } else {
                inputType = InputType.URL;
            }
            return PlaceUrlAnalysisResponse.builder()
                    .inputType(inputType)
                    .url(url)
                    .name(name)
                    .regionName(regionName)
                    .category(getNullableText(result, "category"))
                    .memo(getNullableText(result, "memo"))
                    .latitude(null)
                    .longitude(null)
                    .build();

        } catch(Exception e) {
            throw new RuntimeException("Gemini 응답 JSON을 처리하는 중 오류가 발생했습니다.", e);
        }
    }

    private String getNullableText(JsonNode node, String fieldName) {

        JsonNode value = node.get(fieldName);

        if(value == null || value.isNull()) {
            return null;
        }

        String text = value.asText();

        return text.isBlank() ? null : text.trim();
    }

    private PlaceUrlAnalysisResponse emptyResponse(String url) {

        return PlaceUrlAnalysisResponse.builder()
                .inputType(InputType.URL)
                .url(url)
                .name(null)
                .regionName(null)
                .category(null)
                .memo(null)
                .latitude(null)
                .longitude(null)
                .build();
    }
}