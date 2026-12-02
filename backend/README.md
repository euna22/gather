# [백엔드] 실행 매뉴얼: 소스 코드 실행 환경 및 실행 방법

## 실행 환경

- Java JDK 21
- Spring Boot 4.0.6
- Gradle 9.4.1 — 저장소에 포함된 Gradle Wrapper 사용
- MySQL 8.x
- Redis
- 외부 연동 서비스: 카카오·구글 로그인 API, 카카오맵 API

## 환경 설정

### 0. git clone

### 1. application.example을 복사하여 application.yml 파일 생성

```yaml
spring:
  application:
    name: gather
  datasource:
    url: jdbc:mysql://localhost:3307/gather
    username: YOUR_DB_USERNAME
    password: YOUR_DB_PASSWORD

  security:
    oauth2:
      client:
        registration:
          kakao:
            client-id: KAKAO_CLIENT_ID
            client-secret: KAKAO_CLIENT_SECRET
            client-authentication-method: CLIENT_SECRET_POST
            authorization-grant-type: AUTHORIZATION_CODE
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
            scope:
              - profile_nickname
              - account_email
            client-name: Kakao

          google:
            client-id: GOOGLE_CLIENT_ID
            client-secret: GOOGLE_CLIENT_SECRET
            authorization-grant-type: AUTHORIZATION_CODE
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
            scope:
              - email
              - profile

  data:
    redis:
      host: REDIS_HOST
      port: 6379
      password: REDIS_PASSWORD
      ssl:
        enabled: true

jwt:
  secret: "<충분히 긴 임의의 JWT 서명키>"
  expiration: 86400000

kakao:
  map-rest-api-key: KAKAO_MAP_API_KEY

gather:
  candidate:
    max: 6
    initial-radius: 3000


gemini:
  api-key: YOUR_GEMINI_API_KEY
  model: gemini-3.5-flash-lite

frontend:
  redirect-url: http://localhost:8081/home

app:
  auth:
    cookie:
      secure: true
      same-site: None
    app-redirect-url: "gather://login-callback"
```

| 설정 항목 | 용도 |
|---|---|
| `spring.data.redis` | 만남 지역 추천 시 사용하는 Redis 연결 |
| `kakao.map-rest-api-key` | 만남 지역 추천 |
| `kakao`, `google` | 소셜 로그인 및 계정 연동 |


## 실행 방법

`backend` 폴더의 상위 폴더에서 다음 명령 실행

```powershell
cd backend
.\gradlew.bat bootRun
```

실행 후 기본 API 주소는 <http://localhost:8080>

테스트와 배포용 JAR 빌드는 백엔드 폴더에서 수행

```powershell
.\gradlew.bat test
.\gradlew.bat bootJar
```

Linux/macOS 환경에서는 다음 명령 사용

```bash
bash gradlew test
bash gradlew bootRun
```