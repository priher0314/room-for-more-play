# THIRD_PARTY_LICENSES.md — 외부 구성 요소와 라이선스

## 게임 코드
- `src/`, `data/`, `tools/`, `tests/`의 모든 코드와 데이터는 이 프로젝트에서 작성했다.
  외부 Lua 라이브러리를 복사해 넣지 않았다(JSON 처리 `src/utils/serialization.lua`도 직접 구현).

## 엔진: LÖVE 11.5
- 라이선스: **zlib** — https://love2d.org
- Windows 빌드(`build.bat`)는 `love.exe`와 아래 DLL을 함께 배포한다. LÖVE가 포함한 라이브러리 전체 목록과
  라이선스 원문은 LÖVE 설치 폴더의 `license.txt`에 있으며, 빌드 결과물에 `LOVE-license.txt`로 그대로 복사된다.

| 구성 요소 | 라이선스 | 비고 |
|---|---|---|
| LÖVE | zlib | 엔진 |
| LuaJIT (`lua51.dll`) | MIT | |
| SDL2 (`SDL2.dll`) | zlib | |
| OpenAL Soft (`OpenAL32.dll`) | LGPL 2.1 이상 (일부 파일 다른 라이선스) | 동적 링크 DLL로 배포. 교체 가능해야 함 |
| libmpg123 (`mpg123.dll`) | LGPL 2.1 | 동적 링크 DLL로 배포 |
| FreeType, LodePNG, stb_image, dr_flac, GLAD, glslang, LZ4, xxHash 등 | `license.txt` 참조 | love.dll에 포함 |
| Microsoft Visual C++ 런타임 (`msvcp120.dll`, `msvcr120.dll`) | Microsoft 재배포 조건 | LÖVE 공식 배포판에 포함된 파일 |

LGPL 구성 요소(OpenAL Soft, mpg123)는 별도 DLL로 두고 수정하지 않았다. 상용 배포 시 `LOVE-license.txt`를 함께
제공하고, 사용자가 DLL을 교체할 수 있는 상태를 유지한다.

## 웹 버전 엔진: love.js 11.4.1
- 라이선스: **MIT** — https://github.com/Davidobot/love.js (npm `love.js`). LÖVE 11.4를 Emscripten으로 옮긴 것으로,
  LÖVE와 그 라이브러리의 라이선스(위 표)를 따른다. 웹 버전(`dist/web`)에만 들어가며, `love.js`는 저장 관련 두 곳을 고쳐서 쓴다
  (`tools/build/build_web.ps1` 참고).

## 글꼴: Noto Sans KR (번들)
- 파일: `assets/fonts/NotoSansKR-Regular.otf`, `NotoSansKR-Bold.otf` (버전 2.004, 수정하지 않음)
- 저작권: Copyright 2014-2021 Adobe (http://www.adobe.com/)
- 출처: https://github.com/notofonts/noto-cjk (`Sans/SubsetOTF/KR`)
- 라이선스: **SIL Open Font License 1.1** — 원문 `assets/fonts/OFL.txt`. 게임과 함께 판매·배포할 수 있고,
  글꼴 파일만 따로 판매하는 것은 금지. 빌드 결과물에 `NotoSansKR-OFL.txt`로 함께 들어가며, 게임 안 만든 사람들 화면에도 표시.
- `assets/fonts/main.ttf`를 넣으면 그 글꼴이 우선 쓰인다. 그 경우 이 표에 그 글꼴의 저작권·라이선스를 추가한다.
- 시스템 글꼴(맑은 고딕 등)은 번들 글꼴이 없을 때만 쓰는 예비 수단이며 배포물에 넣지 않는다.

## 그림 · 소리
- 현재 모든 그림과 소리는 이 프로젝트의 코드가 만든 임시 에셋이며 외부 소스가 없다.
- 최종 에셋을 외부 도구/서비스로 만들면 그 도구의 상업적 이용 조건을 확인해 여기에 기록한다.
