# [프론트엔드] 실행 메뉴얼: 소스 코드 실행 환경 및 실행 방법

## 실행 환경

- Node.js 22.x
- npm 10.x
- Expo SDK 54
- React Native 0.81.5

## 환경변수 설정

`frontend/.env` 파일에 다음 값 설정

```dotenv
EXPO_PUBLIC_BASE_URL=<백엔드 서버 주소>
EXPO_PUBLIC_MAP_PAGE_URL=http://localhost:8081/kakao-picker.html
```

## 실행 방법

프로젝트 루트에서 다음 명령을 실행

```bash
cd frontend
npm ci
npx expo start
```