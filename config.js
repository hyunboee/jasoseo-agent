// 화면(브라우저)용 공개 설정입니다.
// Supabase publishable 키는 브라우저에 노출되도록 설계된 공개 키이며,
// 실제 데이터는 로그인 + RLS(지정 계정만 접근)로 보호됩니다. 서버용 비밀 키(service_role)는 절대 여기에 넣지 마세요.
window.APP_CONFIG = {
  supabaseUrl: 'https://zwqvqkzfdvmlnjiyeyrv.supabase.co',
  supabaseKey: 'sb_publishable_TZ5rGIcKTt7QQqM5GZRS4g_haXYi_eH',
  actionsUrl: 'https://github.com/hyunboee/jasoseo-agent/actions/workflows/daily-crawl.yml',
  // PC 에서 agent.py 서버를 쓸 때만 'http://localhost:8000' (웹 배포본에서는 비워 둡니다)
  backendUrl: ''
};
