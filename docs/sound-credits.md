# 소리 출처

## GeneralUser GS

- GeneralUser GS v2.0.3 — S. Christian Collins, https://www.schristiancollins.com
- 라이선스: GeneralUser GS License v2.0 (원문: `public/soundfont/GeneralUser-GS-LICENSE.txt`). 재배포 허용
- 이 저장소에는 원본 전체(약 32 MB)가 아니라 잼에 쓰는 일부만 줄인 `public/soundfont/band-master.sf2`를 둔다(약 8.5 MB, 상한 12 MB, 샘플은 다시 압축하지 않음)

## spessasynth_core

- 4.4.15, Apache-2.0. 사운드폰트를 읽고 오디오 워크릿에서 소리를 만든다

## 남긴 프리셋

멜로디(프로그램: 남긴 음 범위)

| 프로그램 | 악기 | 음 범위 |
|---|---|---|
| 0 | 피아노 | 36~96 |
| 4 | 일렉 피아노 | 36~96 |
| 16 | 오르간 | 36~96 |
| 27 | 클린 기타 | 40~88 |
| 29 | 오버드라이브 기타 | 40~88 |
| 30 | 디스토션 기타(메탈) | 40~88 |
| 32 | 어쿠스틱 베이스 | 28~60 |
| 33 | 핑거 베이스 | 28~60 |
| 34 | 피크 베이스(메탈) | 28~60 |
| 89 | 따뜻한 패드 | 36~96 |

드럼 킷: 0 Standard · 32 Jazz · 40 Brush (GM 드럼 번호 35~51, 53)

계획 2에서 8 MB에 맞추려고 30·34·89의 음역을 줄였다가, 계획 4에서 상한을 12 MB로 올리고 원래대로 되살렸다(결정 기록 22, 35).

## 만드는 법

GeneralUser GS v2.0.3 원본 파일을 내려받아 다음을 실행한다.

```
node scripts/make-sf2.mjs <GeneralUser-GS.sf2 경로>
```

출력은 `public/soundfont/band-master.sf2`. 프리셋 목록은 `scripts/make-sf2.mjs`와 `src/audio/engine/gmMap.ts`가 같아야 한다(`gmMap.test.ts`가 확인).
