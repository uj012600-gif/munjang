 "use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Work = { id: string; title: string; description: string | null; updated_at: string };
type Chapter = { id: string; work_id: string; title: string; content: string; updated_at: string };

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [works, setWorks] = useState<Work[]>([]);
  const [selected, setSelected] = useState<Work | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session?.user) loadWorks(); }, [session]);

  async function auth() {
    setBusy(true); setMessage("");
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup") setMessage("가입 요청이 완료됐어. 이메일 인증이 필요하면 메일함을 확인해 줘.");
  }

  async function loadWorks() {
    const { data, error } = await supabase.from("works").select("*").order("updated_at", { ascending: false });
    if (error) setMessage("작품 목록을 불러오지 못했어. Supabase SQL 설정을 확인해 줘.");
    else setWorks(data ?? []);
  }

  async function addWork() {
    const title = window.prompt("새 작품 제목을 입력해 줘.");
    if (!title?.trim()) return;
    const { error } = await supabase.from("works").insert({ title: title.trim(), description: "" });
    if (error) setMessage(error.message); else loadWorks();
  }

  async function openWork(work: Work) {
    setSelected(work); setChapter(null);
    const { data, error } = await supabase.from("chapters").select("*").eq("work_id", work.id).order("created_at");
    if (error) setMessage("원고를 불러오지 못했어. SQL 설정을 확인해 줘.");
    else setChapters(data ?? []);
  }

  async function addChapter() {
    if (!selected) return;
    const { data, error } = await supabase.from("chapters").insert({ work_id: selected.id, title: "새로운 화", content: "" }).select().single();
    if (error) setMessage(error.message);
    else { setChapters([...chapters, data]); setChapter(data); }
  }

  async function saveChapter() {
    if (!chapter) return;
    setBusy(true);
    const { error } = await supabase.from("chapters").update({ title: chapter.title, content: chapter.content, updated_at: new Date().toISOString() }).eq("id", chapter.id);
    setBusy(false);
    setMessage(error ? error.message : "저장했어.");
    if (!error) setChapters(chapters.map(c => c.id === chapter.id ? chapter : c));
  }

  const count = useMemo(() => chapter?.content.replace(/\s/g, "").length ?? 0, [chapter?.content]);

  if (!session) return <main className="authWrap"><section className="authCard">
    <div className="brandMark">문장<span>.</span></div><p className="muted">나만의 소설 작업실</p>
    <h1>{mode === "login" ? "다시 만나서 반가워." : "작업실을 시작해 보자."}</h1>
    <label>이메일<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="이메일 주소" /></label>
    <label>비밀번호<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="8자 이상 권장" /></label>
    <button className="primary full" disabled={busy || !email || !password} onClick={auth}>{busy ? "처리 중..." : mode === "login" ? "로그인" : "회원가입"}</button>
    <button className="linkBtn" onClick={()=>{setMode(mode === "login" ? "signup" : "login");setMessage("");}}>{mode === "login" ? "처음이야? 회원가입" : "이미 계정이 있어? 로그인"}</button>
    {message && <p className="notice">{message}</p>}
  </section></main>;

  return <main className="appShell">
    <aside className="sidebar"><div className="brandMark">문장<span>.</span></div><p className="sideCaption">YOUR WRITING SPACE</p>
      <button className="sideItem active">▤　내 작품</button><div className="sideBottom"><span>{session.user.email}</span><button className="linkBtn" onClick={()=>supabase.auth.signOut()}>로그아웃</button></div>
    </aside>
    <section className="mainPanel">
      <header className="topbar"><div><p className="eyebrow">WRITING STUDIO</p><h1>{selected ? selected.title : "나의 작업실"}</h1></div>{selected && <button className="ghost" onClick={()=>{setSelected(null);setChapter(null);}}>← 작품 목록</button>}</header>
      {message && <div className="notice">{message}<button onClick={()=>setMessage("")}>닫기</button></div>}
      {!selected ? <><div className="sectionHead"><div><h2>내 작품</h2><p className="muted">이야기의 시작을 이곳에 모아 둬.</p></div><button className="primary" onClick={addWork}>＋ 새 작품</button></div>
        {works.length ? <div className="workGrid">{works.map(w=><button className="workCard" key={w.id} onClick={()=>openWork(w)}><span className="cardIcon">✦</span><strong>{w.title}</strong><small>{w.description || "아직 작품 소개가 없어."}</small><em>마지막 수정 {new Date(w.updated_at).toLocaleDateString("ko-KR")}</em></button>)}</div> : <div className="empty"><div>✧</div><h3>아직 작품이 없어.</h3><p>첫 작품을 만들고 이야기를 시작해 봐.</p><button className="primary" onClick={addWork}>첫 작품 만들기</button></div>}
      </> : <div className="editorLayout"><div className="chapterList"><div className="sectionHead"><h2>원고 목록</h2><button className="smallAdd" onClick={addChapter}>＋ 화 추가</button></div>{chapters.map(c=><button key={c.id} className={`chapterItem ${chapter?.id===c.id?"chosen":""}`} onClick={()=>setChapter(c)}>{c.title}</button>)}{!chapters.length&&<p className="muted">아직 작성한 화가 없어.</p>}</div>
        <div className="editor">{chapter ? <><input className="titleInput" value={chapter.title} onChange={e=>setChapter({...chapter,title:e.target.value})}/><textarea value={chapter.content} onChange={e=>setChapter({...chapter,content:e.target.value})} placeholder="이야기를 시작해 봐."/><div className="editorFoot"><span>{count.toLocaleString()}자 · 공백 제외</span><button className="primary" onClick={saveChapter} disabled={busy}>{busy?"저장 중...":"저장하기"}</button></div></> : <div className="empty"><div>✎</div><h3>원고를 선택하거나 새 화를 만들어 줘.</h3></div>}</div>
      </div>}
    </section>
  </main>;
}
