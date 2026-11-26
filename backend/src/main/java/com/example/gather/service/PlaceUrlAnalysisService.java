package com.example.gather.service;

import com.example.gather.dto.PlaceUrlAnalysisResponse;
import com.example.gather.entity.InputType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.io.IOException;

@Service
@Slf4j
@RequiredArgsConstructor
public class PlaceUrlAnalysisService {

    private final UrlContentExtractor urlContentExtractor;
    private final GeminiService geminiService;

    public PlaceUrlAnalysisResponse analyzeUrl(String url) {

        // URL 기본 검증
        if(url == null || url.isBlank()) {
            throw new IllegalArgumentException("URL을 입력해주세요.");
        }

        // URL에서 텍스트 추출
        String content;

        try {
            content = urlContentExtractor.extract(url);

        } catch(IOException e) {

            // 페이지 접근 실패 시 AI에게 추측하게 하지 않음
            content = "";
        }
        // 추출된 텍스트가 없으면 빈 결과 반환
        if (content == null || content.isBlank() || content.equals("페이지 제목: Instagram")) {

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

        // Gemini API 호출
        PlaceUrlAnalysisResponse response = geminiService.extractPlaceInfo(url, content);
        return response;
    }
}