import json,sys
src=lambda f:open('src/'+f,encoding='utf-8').read()
shell=src('shell.html');maps=json.load(open('src/maps.json'))
game,mp=src('game.js'),src('mp.js')
def build(net,head,meta,out):
    h=shell.replace('/*MAPS*/','const MAPS='+json.dumps(maps,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+';')
    h=h.replace('/*GAME*/',game).replace('/*NET*/',src(net)).replace('/*MP*/',mp).replace('<!--HEAD_EXTRA-->',head).replace('<!--META-->',meta)
    open(out,'w',encoding='utf-8').write(h);print(out,len(h.encode()))
desc='لعبة استراتيجية لحظية بملء الشاشة لغزو الأقاليم على جزيرة أو على خرائط المملكة والخليج والعالم. يسحب اللاعب جيوشه بين الأقاليم ويستخدم قوى التجميد والدرع والمضاعفة، مع حملة من 30 مرحلة ولعب جماعي برمز غرفة وفرق.'
build('net-peer.js','<script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js" defer></script>','<meta name="description" content="%s">'%desc,'out/web/index.html')
import shutil;shutil.copy('out/web/index.html','index.html')
build('net-room.js','','<meta name="claude:search" content="%s من نوع ألعاب غزو الدول وألعاب io.">'%desc,'out/artifact/index.html')
build('net-loop.js','','','out/test/index.html')
