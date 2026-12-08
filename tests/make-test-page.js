const fs=require('fs'), path=require('path');
const proj=process.argv[2], out=process.argv[3];
let html=fs.readFileSync(path.join(proj,'index.html'),'utf8');
const base=require('url').pathToFileURL(proj).href+'/';
const seed=`<script>
(function(){
 const p=n=>String(n).padStart(2,'0'); const D=(o)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
 const t=D(0), y=D(-1); const W=o=>{const d=new Date();d.setDate(d.getDate()+o);return d.getDay();};
 const data={version:1,genres:['課題','やりたいこと','生活'],
  todos:[{id:'t1',title:'英語のレポート（2000字）',genre:'課題',due:D(2),done:false,createdAt:1},
         {id:'t2',title:'統計学の小テスト勉強',genre:'課題',due:D(0),done:false,createdAt:2},
         {id:'t3',title:'部屋の片付け',genre:'生活',due:'',done:false,createdAt:3},
         {id:'t4',title:'ギターの練習',genre:'やりたいこと',due:'',done:false,createdAt:4},
         {id:'t5',title:'マクロ経済の課題',genre:'課題',due:D(-1),done:false,createdAt:5},
         {id:'t6',title:'免許の更新',genre:'生活',due:D(-3),done:true,doneAt:D(-3),createdAt:6}],
  days:{},events:[{id:'e1',date:t,time:'18:00',title:'バイト'},{id:'e2',date:D(3),time:'',title:'サークルの飲み会'}],
  money:[{id:'m1',date:t,kind:'out',cat:'conbini',amount:540,memo:'昼ごはん',createdAt:1},{id:'m2',date:t,kind:'out',cat:'jisui',amount:1280,memo:'スーパーで夕飯の材料',createdAt:2},
         {id:'m3',date:y,kind:'out',cat:'gaishoku',amount:980,memo:'ラーメン',createdAt:3},{id:'m4',date:y,kind:'out',cat:'shumi',amount:3200,memo:'',createdAt:4},
         {id:'m5',date:D(-5),kind:'in',cat:'baito',amount:42000,memo:'11月分',createdAt:5},{id:'m6',date:D(-5),kind:'out',cat:'tsushin',amount:1650,memo:'スマホ代',createdAt:6}],
  repeats:[{id:'r1',title:'寝る前に部屋を整える',kind:'task',days:[0,1,2,3,4,5,6],lead:6,genre:'',start:D(-10),lastDue:''},{id:'r2',title:'統計学の週課題',kind:'kadai',days:[W(3)],lead:6,genre:'課題',start:D(-10),lastDue:''},{id:'r3',title:'燃えるゴミの日',kind:'note',days:[W(0),W(3)],lead:6,genre:'',start:D(-10),lastDue:''}],
  memos:[{id:'n1',text:'明日の買い物でアイスも買っていいかも',done:false,createdAt:Date.now()-3600e3},{id:'n2',text:'気になる：NotionとObsidianの違い\\nあとで調べる',done:false,createdAt:Date.now()-86400e3},{id:'n3',text:'シャンプー切れそう',done:true,createdAt:Date.now()-2*86400e3}],
  settings:{budget:50000,lastCat:{out:'jisui',in:'baito'}}};
 data.days[t]={tasks:[{id:'a1',title:'統計学の小テスト勉強',done:true,todoId:'t2'},{id:'a2',title:'洗濯する',done:true,todoId:null},{id:'a3',title:'英語のレポート（2000字）',done:false,todoId:'t1'},{id:'a4',title:'23時までに寝る',done:false,todoId:null}],journal:{text:'午前中はだらだらしてしまったけど、午後から小テストの勉強はできた。\\n明日はレポートを半分まで進める。',mood:4},workout:[{id:'w1',name:'腕立て伏せ',weight:'',reps:'15',sets:'3',note:''},{id:'w2',name:'スクワット',weight:'',reps:'20',sets:'3',note:'脚がきつい'}]};
 data.days[y]={tasks:[{id:'b1',title:'マクロ経済の課題',done:false,todoId:'t5'},{id:'b2',title:'ジムに行く',done:true,todoId:null},{id:'b3',title:'部屋の掃除機がけ',done:false,todoId:null},{id:'b4',title:'寝る前に部屋を整える',done:false,todoId:null,repeatId:'r1'}],repeats:['r1'],journal:{text:'課題が終わらなかった…',mood:2},workout:[{id:'w3',name:'ベンチプレス',weight:'40',reps:'10',sets:'3',note:''}]};
 data.days[D(-4)]={tasks:[],journal:{text:'',mood:5},workout:[{id:'w4',name:'腕立て伏せ',weight:'',reps:'12',sets:'3',note:''}]};
 localStorage.setItem('jibun-techo-v1',JSON.stringify(data));
})();
</script>`;
html=html.replace('<head>','<head><base href="'+base+'">').replace('<script src="js/core.js">',seed+'\n<script src="js/core.js">');
html=html.replace('</body>',`<script>const q=new URLSearchParams(location.search).get('open'); if(q==='money')ACTIONS.newMoney({dataset:{}}); if(q==='settings')openSettings(); if(q==='workout')openWorkoutSheet(todayStr()); if(q==='pick')openPickSheet(); if(q==='week'){ui.calMode='week';render();} if(q==='repeat')openRepeatSheet('r2'); if(q==='newrepeat')openRepeatSheet(); if(q==='ai'){go('memo');openAiMemoSheet();} if(q==='cal'){ui.calSel=addDays(todayStr(),-1);render();}</script></body>`);
fs.writeFileSync(out,html);
console.log(base);
