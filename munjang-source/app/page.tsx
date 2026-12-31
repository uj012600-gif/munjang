```
"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Work={id:string;title:string;description:string|null;updated_at:string};
type Chapter={id:string;work_id:string;title:string;content:string;updated_at:string};
type Category="characters"|"world"|"events"|"foreshadowing"|"ideas";
type Entry={id:string;work_id:string;category:Category;title:string;content:string;status:string|null;event_date:string|null;chapter_id:string|null;created_at:string;updated_at:string};



type ContextSuggestion={start:number;end:number;original:string;replacement:string;reason:string;context:string};

// 외부 API나 서버 전송 없이 브라우저 안에서 동작하는 규칙 기반 문맥 추천기.
// 확실도가 높은 자주 틀리는 표현만 제안하고, 원문은 자동으로 바꾸지 않는다.
function getContextSuggestions(text:string):ContextSuggestion[]{
  // 문맥을 함께 살펴야 하는 표현은 문장 안의 주변 단어를 조건으로 검사한다.
  // 원문은 자동 수정하지 않고, 사용자가 제안을 선택했을 때만 바뀐다.
  const rules:{pattern:RegExp;replacement:string;reason:string}[]=[
    {pattern:/됬/g,replacement:"됐",reason:"'되었다'의 준말은 '됐다'입니다."},
    {pattern:/되요/g,replacement:"돼요",reason:"'되어요'로 바꿀 수 있으므로 '돼요'가 맞습니다."},
    {pattern:/되서/g,replacement:"돼서",reason:"'되어서'의 준말은 '돼서'입니다."},
    {pattern:/됄/g,replacement:"될",reason:"미래나 가능을 나타낼 때는 '될'로 씁니다."},
    {pattern:/웬지/g,replacement:"왠지",reason:"'왜인지'가 줄어든 말은 '왠지'입니다."},
    {pattern:/왠일/g,replacement:"웬일",reason:"뜻밖의 일을 뜻하는 말은 '웬일'입니다."},
    {pattern:/왠만/g,replacement:"웬만",reason:"올바른 표기는 '웬만하다'입니다."},
    {pattern:/몇일/g,replacement:"며칠",reason:"날짜를 나타내는 말은 '며칠'입니다."},
    {pattern:/어떻해/g,replacement:"어떡해",reason:"'어떻게 해'가 줄어든 말은 '어떡해'입니다."},
    {pattern:/어의없/g,replacement:"어이없",reason:"올바른 표기는 '어이없다'입니다."},
    {pattern:/오랫만/g,replacement:"오랜만",reason:"올바른 표기는 '오랜만'입니다."},
    {pattern:/역활/g,replacement:"역할",reason:"올바른 표기는 '역할'입니다."},
    {pattern:/구지/g,replacement:"굳이",reason:"올바른 표기는 '굳이'입니다."},
    {pattern:/일일히/g,replacement:"일일이",reason:"올바른 표기는 '일일이'입니다."},
    {pattern:/금새/g,replacement:"금세",reason:"'지금 바로'라는 뜻은 '금세'입니다."},
    {pattern:/설레임/g,replacement:"설렘",reason:"'설레다'의 명사형은 '설렘'입니다."},
    {pattern:/희안/g,replacement:"희한",reason:"올바른 표기는 '희한하다'입니다."},
    {pattern:/할께/g,replacement:"할게",reason:"의지를 나타내는 어미는 '-ㄹ게'입니다."},
    {pattern:/뵈요/g,replacement:"봬요",reason:"'뵈어요'의 준말은 '봬요'입니다."},
    {pattern:/가르키/g,replacement:"가리키",reason:"방향이나 대상을 손가락 등으로 나타내는 말은 '가리키다'입니다. '가르치다'와 구별해야 합니다."},
    {pattern:/가르켰/g,replacement:"가리켰",reason:"대상을 손가락 등으로 나타냈다는 뜻은 '가리켰다'입니다."},
    {pattern:/가르킬/g,replacement:"가리킬",reason:"대상을 나타낸다는 뜻은 '가리키다'입니다."},
    {pattern:/가르켜/g,replacement:"가리켜",reason:"대상을 나타낸다는 뜻은 '가리키다'입니다."},
    {pattern:/바램/g,replacement:"바람",reason:"희망이나 소망을 뜻하는 명사는 '바람'입니다. '바래다'는 색이 옅어지거나 누렇게 변한다는 뜻입니다."},
    {pattern:/문제를\s*맞췄/g,replacement:"문제를 맞혔",reason:"문제의 정답을 알아내는 뜻은 '맞히다'입니다."},
    {pattern:/정답을\s*맞췄/g,replacement:"정답을 맞혔",reason:"정답은 '맞히다'를 사용합니다."},
    {pattern:/시간을\s*맞혔/g,replacement:"시간을 맞췄",reason:"시간이나 기준을 조정하는 뜻은 '맞추다'입니다."},
    {pattern:/(병|감기|상처|증상)이\s*낳았다/g,replacement:"$1이 나았다",reason:"병이나 증상이 좋아졌다는 뜻은 '낫다'의 활용형인 '나았다'입니다."},
    {pattern:/(병|감기|상처|증상)이\s*낳으면/g,replacement:"$1이 나으면",reason:"병이나 증상이 좋아진다는 뜻은 '낫다'의 활용형인 '나으면'입니다."},
    {pattern:/(병|감기|상처|증상)이\s*낳아야/g,replacement:"$1이 나아야",reason:"병이나 증상이 좋아진다는 뜻은 '나아야'입니다."},
    {pattern:/(아이|아기|자식)을\s*낫/g,replacement:"$1을 낳",reason:"아이를 세상에 태어나게 한다는 뜻은 '낳다'입니다."},
    {pattern:/할수있/g,replacement:"할 수 있",reason:"의존 명사 '수'는 앞말과 띄어 씁니다."},
    {pattern:/될수있/g,replacement:"될 수 있",reason:"의존 명사 '수'는 앞말과 띄어 씁니다."},
    {pattern:/할수없/g,replacement:"할 수 없",reason:"의존 명사 '수'는 앞말과 띄어 씁니다."},
    {pattern:/것같/g,replacement:"것 같",reason:"의존 명사 '것'은 앞말과 띄어 씁니다."},
    {pattern:/할려고/g,replacement:"하려고",reason:"의도를 나타내는 표현은 '하려고'입니다."},
    {pattern:/그럴려고/g,replacement:"그러려고",reason:"'그러려고'가 올바른 활용입니다."},
    {pattern:/어떻든지/g,replacement:"어떻든지",reason:"문맥에 따라 맞는 표현일 수 있어 자동 교정하지 않습니다."},
    {pattern:/왠만하면/g,replacement:"웬만하면",reason:"올바른 표기는 '웬만하면'입니다."},
    {pattern:/되려/g,replacement:"되레",reason:"'도리어'의 뜻이라면 '되레'가 맞습니다. 문맥을 확인해 주세요."},
    {pattern:/않되/g,replacement:"안 돼",reason:"금지를 나타내는 표현은 보통 '안 돼'로 띄어 씁니다."},
    {pattern:/안돼/g,replacement:"안 돼",reason:"'안'은 부사이므로 '돼'와 띄어 씁니다."},
    {pattern:/할수록/g,replacement:"할수록",reason:"'수록'은 어미이므로 붙여 쓰는 표현입니다. 이 표현은 교정 대상이 아닙니다."}
  ];
  const found:ContextSuggestion[]=[];
  for(const rule of rules){
    for(const match of text.matchAll(rule.pattern)){
      if(match.index===undefined)continue;
      const original=match[0];
      const replacement=rule.replacement.includes("$1")?original.replace(rule.pattern,rule.replacement):rule.replacement;
      if(original===replacement)continue;
      const start=match.index,end=start+original.length;
      if(found.some(x=>start<x.end&&end>x.start))continue;
      const left=Math.max(0,start-32),right=Math.min(text.length,end+32);
      found.push({start,end,original,replacement,reason:rule.reason,context:text.slice(left,right)});
    }
  }
  return found.sort((a,b)=>a.start-b.start).slice(0,50);
}

const sections:{id:Category;label:string;desc:string;placeholder:string}[]=[
{id:"characters",label:"인물 사전",desc:"등장인물의 성격과 과거, 능력 등을 정리해 둬.",placeholder:"외모, 성격, 능력, 과거, 목표, 말투 등을 자유롭게 기록해."},
{id:"world",label:"세계관",desc:"장소와 세력, 종족, 규칙 등 이야기의 배경을 정리해.",placeholder:"장소의 특징, 역사, 문화, 세력 관계, 세계의 규칙 등을 기록해."},
{id:"events",label:"사건 연표",desc:"작품 속 주요 사건을 시간순으로 기록해.",placeholder:"사건의 원인, 진행, 결과와 관련 인물을 기록해."},
{id:"foreshadowing",label:"복선 관리",desc:"심어 둔 복선과 회수 여부를 관리해.",placeholder:"복선을 심은 이유, 독자에게 보이는 단서, 회수할 계획 등을 기록해."},
{id:"ideas",label:"아이디어 보관함",desc:"언젠가 쓸 만한 설정과 장면을 모아 둬.",placeholder:"떠오른 장면, 대사, 설정, 소재 등을 적어 둬."}
];

export default function Home(){
const [session,setSession]=useState<any>(null),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[mode,setMode]=useState<"login"|"signup">("login"),[works,setWorks]=useState<Work[]>([]),[selected,setSelected]=useState<Work|null>(null),[chapters,setChapters]=useState<Chapter[]>([]),[chapter,setChapter]=useState<Chapter|null>(null),[active,setActive]=useState<Category|"manuscript">("manuscript"),[entries,setEntries]=useState<Entry[]>([]),[entry,setEntry]=useState<Entry|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[search,setSearch]=useState(""),[saveStatus,setSaveStatus]=useState("저장된 상태");

useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:l}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>l.subscription.unsubscribe();},[]);
useEffect(()=>{if(session?.user)loadWorks();},[session]);

// 원고 자동 저장: 입력이 멈춘 뒤 1.5초 후 저장
useEffect(()=>{
if(!chapter)return;
setSaveStatus("변경 사항 저장 대기 중");
const timer=window.setTimeout(async()=>{
setSaveStatus("자동 저장 중...");
const {error}=await supabase.from("chapters").update({title:chapter.title,content:chapter.content,updated_at:new Date().toISOString()}).eq("id",chapter.id);
if(error){
setSaveStatus("자동 저장 실패");
setMessage(`자동 저장 실패: ${error.message}`);
}else{
setSaveStatus("자동 저장 완료");
setChapters(prev=>prev.map(c=>c.id===chapter.id?{...chapter,updated_at:new Date().toISOString()}:c));
}
},1500);
return()=>window.clearTimeout(timer);
},[chapter?.id,chapter?.title,chapter?.content]);

async function auth(){
setBusy(true);setMessage("");
const r=mode==="signup"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
setBusy(false);
if(r.error)setMessage(r.error.message);
else if(mode==="signup")setMessage("가입 요청이 완료됐어. 이메일 인증이 필요하면 메일함을 확인해 줘.");
}

async function loadWorks(){
const {data,error}=await supabase.from("works").select("*").order("updated_at",{ascending:false});
if(error)setMessage(`작품 목록 오류: ${error.message}`);
else setWorks(data??[]);
}

async function addWork(){
const title=window.prompt("새 작품 제목을 입력해 줘.");
if(!title?.trim())return;
const {error}=await supabase.from("works").insert({title:title.trim(),description:""});
if(error)setMessage(error.message);
else loadWorks();
}

async function deleteWork(w:Work){
if(!window.confirm(`'${w.title}' 작품과 그 안의 모든 원고·설정을 삭제할까?\n삭제한 데이터는 복구할 수 없어.`))return;
const {error}=await supabase.from("works").delete().eq("id",w.id);
if(error)setMessage(`삭제 실패: ${error.message}`);
else{
if(selected?.id===w.id)setSelected(null);
setMessage("작품을 삭제했어.");
loadWorks();
}
}

async function openWork(w:Work){
setSelected(w);setChapter(null);setEntry(null);setActive("manuscript");setMessage("");
const [cr,er]=await Promise.all([
supabase.from("chapters").select("*").eq("work_id",w.id).order("created_at"),
supabase.from("studio_entries").select("*").eq("work_id",w.id).order("updated_at",{ascending:false})
]);
if(cr.error)setMessage(`원고 불러오기 오류: ${cr.error.message}`);
else setChapters(cr.data??[]);
if(er.error)setMessage(`설정 불러오기 오류: ${er.error.message}`);
else setEntries(er.data??[]);
}

async function addChapter(){
if(!selected)return;
const {data,error}=await supabase.from("chapters").insert({work_id:selected.id,title:"새로운 화",content:""}).select().single();
if(error)setMessage(error.message);
else{setChapters([...chapters,data]);setChapter(data);}
}

async function saveChapter(){
if(!chapter)return;
setBusy(true);setSaveStatus("저장 중...");
const {error}=await supabase.from("chapters").update({title:chapter.title,content:chapter.content,updated_at:new Date().toISOString()}).eq("id",chapter.id);
setBusy(false);
setSaveStatus(error?"저장 실패":"저장 완료");
setMessage(error?`저장 실패: ${error.message}`:"원고를 저장했어.");
if(!error)setChapters(chapters.map(c=>c.id===chapter.id?chapter:c));
}

async function deleteChapter(c:Chapter){
if(!window.confirm(`'${c.title}' 원고를 삭제할까? 복구할 수 없어.`))return;
const {error}=await supabase.from("chapters").delete().eq("id",c.id);
if(error)setMessage(`삭제 실패: ${error.message}`);
else{
setChapters(chapters.filter(x=>x.id!==c.id));
if(chapter?.id===c.id)setChapter(null);
setMessage("원고를 삭제했어.");
}
}

async function addEntry(category:Category){
if(!selected)return;
const label=sections.find(s=>s.id===category)?.label??"항목";
const {data,error}=await supabase.from("studio_entries").insert({work_id:selected.id,category,title:`새 ${label} 항목`,content:"",status:category==="foreshadowing"?"미회수":""}).select().single();
if(error)setMessage(`항목 생성 실패: ${error.message}`);
else{setEntries([data,...entries]);setEntry(data);}
}

async function saveEntry(){
if(!entry)return;
setBusy(true);
const {error}=await supabase.from("studio_entries").update({title:entry.title,content:entry.content,status:entry.status,event_date:entry.event_date||null,chapter_id:entry.chapter_id||null,updated_at:new Date().toISOString()}).eq("id",entry.id);
setBusy(false);
setMessage(error?`저장 실패: ${error.message}`:"저장했어.");
if(!error)setEntries(entries.map(e=>e.id===entry.id?entry:e));
}

async function deleteEntry(e:Entry){
if(!window.confirm(`'${e.title}' 항목을 삭제할까?`))return;
const {error}=await supabase.from("studio_entries").delete().eq("id",e.id);
if(error)setMessage(`삭제 실패: ${error.message}`);
else{
setEntries(entries.filter(x=>x.id!==e.id));
if(entry?.id===e.id)setEntry(null);
setMessage("항목을 삭제했어.");
}
}

const count=useMemo(()=>chapter?.content.replace(/\s/g,"").length??0,[chapter?.content]);
const contextSuggestions=useMemo(()=>getContextSuggestions(chapter?.content??""),[chapter?.content]);
const totalCount=useMemo(()=>chapters.reduce((sum,c)=>sum+(c.id===chapter?.id?(chapter?.content??""):c.content).replace(/\s/g,"").length,0),[chapters,chapter?.id,chapter?.content]);
const section=sections.find(s=>s.id===active);
const shown=entries.filter(e=>e.category===active&&`${e.title} ${e.content}`.toLowerCase().includes(search.toLowerCase()));

if(!session)return <main className="authWrap"><section className="authCard"><div className="brandMark">문장<span>.</span></div><p className="muted">나만의 소설 작업실</p><h1>{mode==="login"?"다시 만나서 반가워.":"작업실을 시작해 보자."}</h1><label>이메일<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="이메일 주소"/></label><label>비밀번호<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="비밀번호"/></label><button className="primary full" disabled={busy||!email||!password} onClick={auth}>{busy?"처리 중...":mode==="login"?"로그인":"회원가입"}</button><button className="linkBtn" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"처음이야? 회원가입":"이미 계정이 있어? 로그인"}</button>{message&&<p className="notice">{message}</p>}</section></main>;

return <main className="appShell"><aside className="sidebar"><div className="brandMark">문장<span>.</span></div><p className="sideCaption">YOUR WRITING SPACE</p><button className={`sideItem ${!selected?"active":""}`} onClick={()=>{setSelected(null);setChapter(null);setEntry(null);}}>▤　내 작품</button>{selected&&<nav className="sideNav"><p className="navCaption">작품 관리</p><button className={`navItem ${active==="manuscript"?"chosen":""}`} onClick={()=>{setActive("manuscript");setEntry(null);}}>✎　원고</button>{sections.map(s=><button key={s.id} className={`navItem ${active===s.id?"chosen":""}`} onClick={()=>{setActive(s.id);setChapter(null);setEntry(null);setSearch("");}}>{s.label}</button>)}</nav>}<div className="sideBottom"><span>{session.user.email}</span><button className="linkBtn" onClick={()=>supabase.auth.signOut()}>로그아웃</button></div></aside>

<section className="mainPanel"><header className="topbar"><div><p className="eyebrow">WRITING STUDIO</p><h1>{selected?selected.title:"나의 작업실"}</h1>{selected&&<p style={{margin:"7px 0 0",fontSize:12,color:"var(--muted)"}}>{chapters.length}화 · 전체 {totalCount.toLocaleString()}자(공백 제외)</p>}</div>{selected&&<button className="ghost" onClick={()=>{setSelected(null);setChapter(null);setEntry(null);}}>← 작품 목록</button>}</header>{message&&<div className="notice">{message}<button onClick={()=>setMessage("")}>닫기</button></div>}

{!selected?<><div className="sectionHead"><div><h2>내 작품</h2><p className="muted">이야기의 시작을 이곳에 모아 둬.</p></div><button className="primary" onClick={addWork}>＋ 새 작품</button></div>{works.length?<div className="workGrid">{works.map(w=><article className="workCard" key={w.id}><button className="workOpen" onClick={()=>openWork(w)}><span className="cardIcon">✦</span><strong>{w.title}</strong><small>{w.description||"아직 작품 소개가 없어."}</small><em>마지막 수정 {new Date(w.updated_at).toLocaleDateString("ko-KR")}</em></button><button className="deleteText" onClick={()=>deleteWork(w)}>작품 삭제</button></article>)}</div>:<div className="empty"><div>✧</div><h3>아직 작품이 없어.</h3><p>첫 작품을 만들고 이야기를 시작해 봐.</p><button className="primary" onClick={addWork}>첫 작품 만들기</button></div>}</>
:active==="manuscript"?<div className="editorLayout"><div className="chapterList"><div className="sectionHead"><h2>원고 목록</h2><button className="smallAdd" onClick={addChapter}>＋ 화 추가</button></div>{chapters.map(c=><div className={`chapterRow ${chapter?.id===c.id?"chosen":""}`} key={c.id}><button className="chapterItem" onClick={()=>setChapter(c)}>{c.title}</button><button className="miniDelete" title="원고 삭제" onClick={()=>deleteChapter(c)}>×</button></div>)}{!chapters.length&&<p className="muted">아직 작성한 화가 없어.</p>}</div><div className="editor">{chapter?<><input className="titleInput" value={chapter.title} onChange={e=>setChapter({...chapter,title:e.target.value})}/><p style={{fontSize:11,lineHeight:1.7,color:"var(--muted)",background:"var(--soft)",border:"1px solid var(--line)",borderRadius:8,padding:"10px 12px",margin:"16px 0 0"}}>맞춤법 보조 검사: 아래에 표시되는 제안을 확인하고 필요한 것만 적용해. 브라우저의 한국어 맞춤법 검사도 함께 사용할 수 있어.</p><textarea lang="ko" spellCheck={true} value={chapter.content} onChange={e=>setChapter({...chapter,content:e.target.value})} placeholder="이야기를 시작해 봐."/>{contextSuggestions.length>0&&<section style={{marginTop:14,padding:16,border:"1px solid var(--line)",borderRadius:12,background:"var(--soft)"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:10}}><strong style={{fontSize:14}}>문맥 기반 교정 제안</strong><span style={{fontSize:11,color:"var(--muted)"}}>{contextSuggestions.length}개 발견</span></div><p style={{fontSize:12,color:"var(--muted)",margin:"0 0 12px",lineHeight:1.6}}>자주 혼동하는 표기와 주변 문맥을 기준으로 의심되는 부분을 찾아. 문맥에 따라 정답이 달라질 수 있으니 제안을 확인한 뒤 적용해. 원문은 자동으로 바뀌지 않아.</p><div style={{display:"grid",gap:8}}>{contextSuggestions.map((s,i)=><div key={`${s.start}-${i}`} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:"10px 12px",background:"var(--panel, white)",border:"1px solid var(--line)",borderRadius:9}}><div style={{minWidth:0,flex:1}}><div style={{fontSize:13,marginBottom:4,overflowWrap:"anywhere"}}><span style={{textDecoration:"line-through",color:"var(--muted)"}}>{s.original}</span><span style={{margin:"0 7px",color:"var(--muted)"}}>→</span><strong>{s.replacement}</strong></div><div style={{fontSize:11,color:"var(--muted)",lineHeight:1.5}}>{s.reason}</div><div style={{fontSize:11,color:"var(--muted)",marginTop:4,overflowWrap:"anywhere"}}>…{s.context}…</div></div><button className="smallAdd" onClick={()=>setChapter({...chapter,content:chapter.content.slice(0,s.start)+s.replacement+chapter.content.slice(s.end)})}>적용</button></div>)}</div></section>}<div className="editorFoot"><span>{count.toLocaleString()}자 · 공백 제외 · {saveStatus}</span><div className="actionRow"><button className="danger" onClick={()=>deleteChapter(chapter)}>삭제</button><button className="primary" onClick={saveChapter} disabled={busy}>{busy?"저장 중...":"저장하기"}</button></div></div></>:<div className="empty"><div>✎</div><h3>원고를 선택하거나 새 화를 만들어 줘.</h3></div>}</div></div>
:<div className="libraryLayout"><div className="sectionHead"><div><h2>{section?.label}</h2><p className="muted">{section?.desc}</p></div><button className="primary" onClick={()=>addEntry(active)}>＋ 추가</button></div><input className="searchInput" value={search} onChange={e=>setSearch(e.target.value)} placeholder="이 목록에서 검색하기"/><div className="libraryGrid"><div className="entryList">{shown.map(e=><button key={e.id} className={`entryCard ${entry?.id===e.id?"chosen":""}`} onClick={()=>setEntry(e)}><strong>{e.title}</strong><small>{e.status||e.content.slice(0,65)||"내용 없음"}</small>{e.event_date&&<em>{e.event_date}</em>}</button>)}{!shown.length&&<p className="muted emptyHint">아직 항목이 없어. 새 항목을 추가해 봐.</p>}</div><div className="entryEditor">{entry?<><input className="titleInput" value={entry.title} onChange={e=>setEntry({...entry,title:e.target.value})}/>{active==="events"&&<label className="fieldLabel">사건 날짜<input type="date" value={entry.event_date??""} onChange={e=>setEntry({...entry,event_date:e.target.value})}/></label>}{active==="foreshadowing"&&<label className="fieldLabel">회수 상태<select value={entry.status??"미회수"} onChange={e=>setEntry({...entry,status:e.target.value})}><option>미회수</option><option>회수 완료</option><option>보류</option></select></label>}{(active==="events"||active==="foreshadowing")&&<label className="fieldLabel">연결할 원고<select value={entry.chapter_id??""} onChange={e=>setEntry({...entry,chapter_id:e.target.value||null})}><option value="">연결 안 함</option>{chapters.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>}<textarea className="entryTextarea" value={entry.content} onChange={e=>setEntry({...entry,content:e.target.value})} placeholder={section?.placeholder}/><div className="editorFoot"><span>수정 후 저장하기를 눌러 줘.</span><div className="actionRow"><button className="danger" onClick={()=>deleteEntry(entry)}>삭제</button><button className="primary" onClick={saveEntry} disabled={busy}>{busy?"저장 중...":"저장하기"}</button></div></div></>:<div className="empty"><div>✧</div><h3>항목을 선택하거나 새로 추가해 줘.</h3></div>}</div></div></div>}
</section></main>;
}
```
