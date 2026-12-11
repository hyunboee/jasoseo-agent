#!/bin/sh
# 커밋 직전에 실행: 화면 우측 상단 버전(APP_BUILD)과 version.json 을 갱신한다
cd "$(git rev-parse --show-toplevel)" || exit 1
N=$(( $(git rev-list --count HEAD 2>/dev/null || echo 0) + 1 ))
D=$(TZ=Asia/Seoul date '+%m-%d %H:%M')
V="v${N}"
printf '{"v":"%s","date":"%s"}\n' "$V" "$D" > version.json
python3 - "$V" "$D" <<'PY'
import re,sys
v,d=sys.argv[1],sys.argv[2]
s=open('index.html',encoding='utf-8').read()
s2=re.sub(r"const APP_BUILD = \{[^}]*\};", "const APP_BUILD = {v:'%s',date:'%s'};"%(v,d), s)
if s2!=s: open('index.html','w',encoding='utf-8').write(s2)
PY
