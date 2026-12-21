# SyncNote Music

Windows에서 PC에 저장한 음악을 들으며 가사 시간을 맞출 수 있는 플레이어입니다.

**[Windows x64 실행 파일 다운로드](https://github.com/daimaru-257/SyncNoteMusic/releases/download/v2.0.0/SyncNoteMusic.exe)** · [릴리스 안내](https://github.com/daimaru-257/SyncNoteMusic/releases/tag/v2.0.0)

![음악 보관함](preview/library.png)

## 시작하기

1. Windows 10 또는 11의 64비트 환경에서 `SyncNoteMusic.exe`를 실행합니다. Microsoft Edge WebView2 런타임과 .NET Framework 4.8이 필요합니다.
2. 왼쪽 아래 **폴더 추가**를 눌러 음악 폴더를 등록합니다. 처음에는 연주곡이 담긴 데모 앨범 6개가 표시됩니다.
3. 곡을 고른 뒤 오른쪽 앨범 표지를 누르면 감상 화면이 열립니다. 가사 아이콘으로 가사를 크게 볼 수 있습니다.
4. 음원과 같은 폴더에 같은 이름의 LRC, SRT 또는 VTT를 두면 자동으로 불러옵니다. MP3의 일부 SYLT 및 시간 표시가 있는 USLT 가사도 지원합니다.
5. **싱크 편집**에서 가사가 늦으면 −0.1초, 빠르면 +0.1초를 누릅니다. **LRC 저장**을 누르면 파일 위치를 지정할 수 있습니다.

보관함 경로와 설정은 이 PC의 `%LOCALAPPDATA%\SyncNote Music`에 저장합니다. 음악 폴더를 보관함에서 제외해도 원본 파일은 그대로 남습니다.

| 앨범 감상 | 전체 화면 가사 |
| --- | --- |
| ![앨범 감상](preview/now.png) | ![가사](preview/focus.png) |

![싱크 편집](preview/edit.png)

## 단축키

| 키 | 동작 |
| --- | --- |
| Space | 재생 또는 일시 정지 |
| ← / → | 5초 이동 |
| ↑ / ↓ | 이전 또는 다음 가사 |
| [ / ] | 전체 가사 시간을 0.1초씩 조정 |
| Ctrl + F | 보관함 검색 |
| Ctrl + S | LRC 저장 |
| F11 / Esc | 가사 전체 화면 열기 또는 돌아가기 |

## 소스에서 빌드하기

Windows x64, PowerShell 7, Node.js 18 이상, .NET Framework 4.8 환경에서 다음 명령을 실행합니다.

```powershell
.\build.ps1
```

첫 빌드 때 NuGet에서 Microsoft WebView2 SDK 1.0.4402.50을 받아 SHA-256을 확인합니다. 결과물은 `outputs\SyncNoteMusic.exe`입니다. WebView2 SDK의 라이선스와 고지는 프로그램의 설정 → 사용법에서 볼 수 있습니다.

### 실행 점검

```powershell
$test = Start-Process -FilePath .\outputs\SyncNoteMusic.exe -ArgumentList '--self-test' -Wait -PassThru -WindowStyle Hidden
$test.ExitCode
```

종료 코드 0은 자동 점검 통과를 의미합니다. 화면 전환, 데모 음원 디코딩, 테스트 폴더와 가사 읽기, 시간 편집 및 LRC 저장을 확인합니다. 실제 소리 출력은 프로그램에서 재생 버튼을 눌러 확인하세요.
