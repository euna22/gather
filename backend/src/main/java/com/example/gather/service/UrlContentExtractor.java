package com.example.gather.service;

import org.jsoup.Connection;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import org.springframework.stereotype.Component;

import org.jsoup.nodes.Document;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;

@Component
public class UrlContentExtractor {

    private static final int TIMEOUT_MS = 10000;
    private static final int MAX_CONTENT_LENGTH = 20000;

    public String extract(String url) throws IOException {

        validateUrl(url);

        Connection.Response response = Jsoup.connect(url)
                .userAgent(
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
                                "AppleWebKit/537.36 (KHTML, like Gecko) " +
                                "Chrome/130.0.0.0 Safari/537.36"
                )
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                .timeout(TIMEOUT_MS)
                .maxBodySize(1_000_000)
                .followRedirects(true)
                .ignoreContentType(true) // 수정: MIME 타입 검사 무시
                .execute();

        // 응답 본문을 직접 HTML로 파싱
        Document document = Jsoup.parse(
                response.body(),
                response.url().toString()
        );

        StringBuilder content = new StringBuilder();

        // 페이지 제목
        addContent(content, "페이지 제목", document.title());

        // Open Graph 메타데이터
        addMetaContent(content, document, "og:title");
        addMetaContent(content, document, "og:description");
        addMetaContent(content, document, "og:site_name");

        // 일반 메타데이터
        addMetaContent(content, document, "description");

        // Twitter 메타데이터
        addMetaContent(content, document, "twitter:title");
        addMetaContent(content, document, "twitter:description");

        // 불필요한 HTML 요소 제거
        document.select(
                "script, style, noscript, iframe, svg, " +
                        "nav, footer, header"
        ).remove();

        // 본문 텍스트
        String bodyText = document.body() != null
                ? document.body().text()
                : "";

        addContent(content, "본문", bodyText);

        String result = content.toString();

        if(result.length() > MAX_CONTENT_LENGTH) {
            result = result.substring(0, MAX_CONTENT_LENGTH);
        }

        return result;
    }

    private void addMetaContent(StringBuilder content, Document document, String attributeValue) {

        Element element = document.selectFirst(
                "meta[property=" + attributeValue + "], " +
                        "meta[name=" + attributeValue + "]"
        );

        if(element != null) {

            String value = element.attr("content");

            addContent(content, attributeValue, value);
        }
    }

    private void addContent(StringBuilder content, String label, String value) {

        if(value == null || value.isBlank()) {
            return;
        }

        content.append("\n")
                .append(label)
                .append(": ")
                .append(value.trim())
                .append("\n");
    }

    private void validateUrl(String url) {

        if(url == null || url.isBlank()) {
            throw new IllegalArgumentException("URL을 입력해주세요.");
        }

        try {

            URI uri = URI.create(url);

            String scheme = uri.getScheme();
            String host = uri.getHost();

            if(scheme == null || !(scheme.equalsIgnoreCase("http")
                    || scheme.equalsIgnoreCase("https"))) {

                throw new IllegalArgumentException("HTTP 또는 HTTPS URL만 허용됩니다.");
            }

            if(host == null || host.isBlank()) {
                throw new IllegalArgumentException("올바른 URL 형식이 아닙니다.");
            }

            if(uri.getUserInfo() != null) {
                throw new IllegalArgumentException("사용자 인증 정보가 포함된 URL은 허용되지 않습니다.");
            }

            validatePublicHost(host);

        } catch(IllegalArgumentException e) {
            throw e;
        } catch(Exception e) {
            throw new IllegalArgumentException("올바른 URL 형식이 아닙니다.");
        }
    }

    private void validatePublicHost(String host) throws IOException {

        String lowerHost = host.toLowerCase();

        if(lowerHost.equals("localhost") || lowerHost.endsWith(".localhost") || lowerHost.endsWith(".local")) {
            throw new IllegalArgumentException("접근할 수 없는 URL입니다.");
        }

        InetAddress[] addresses = InetAddress.getAllByName(host);

        for(InetAddress address : addresses) {
            if(address.isAnyLocalAddress()
                    || address.isLoopbackAddress()
                    || address.isLinkLocalAddress()
                    || address.isSiteLocalAddress()
                    || address.isMulticastAddress()) {

                throw new IllegalArgumentException("내부 네트워크 주소는 접근할 수 없습니다.");
            }
        }
    }
}
