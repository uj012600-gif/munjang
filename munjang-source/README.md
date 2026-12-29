# 문장 — 나만의 소설 작업실

## 포함 기능
- 이메일 회원가입 및 로그인 (Supabase Auth)
- 작품 생성 및 목록
- 작품별 화(챕터) 생성 및 원고 저장
- 공백 제외 글자 수 표시
- 모바일 대응 화면

## 배포 전 필수 설정
1. Supabase 대시보드의 SQL Editor에서 `supabase-setup.sql` 전체 실행
2. Vercel Environment Variables에 아래 두 값 등록
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. GitHub 저장소에 이 프로젝트 파일을 업로드한 뒤 Vercel에서 재배포

환경변수는 `.env.example`을 참고하세요. Secret key는 브라우저 코드에 넣지 마세요.
