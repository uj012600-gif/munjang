
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Work = {
  id: string;
  title: string;
  description: string | null;
  updated_at: string;
};

type Chapter = {
  id: string;
  work_id: string;
  title: string;
  content: string;
  updated_at: string;
};

type Category =
  | "characters"
  | "world"
  | "events"
  | "foreshadowing"
  | "ideas";

type Meta = {
  age?: string;
  role?: string;
  personality?: string;
  appearance?: string;
  goal?: string;
  relationships?: string;
  worldType?: string;
  location?: string;
  rules?: string;
  history?: string;
  canvas_url?: string;
  plantedChapter?: string;
  recoveryChapter?: string;
  participants?: string;
  eventLocation?: string;
  ideaType?: string;
  tags?: string;
  priority?: string;
  progress?: string;
  [key: string]: any;
};

type Entry = {
  id: string;
  work_id: string;
  category: Category;
  title: string;
  content: string;
  status: string | null;
  event_date: string | null;
  chapter_id: string | null;
  image_url?: string | null;
  metadata?: Meta | null;
  created_at: string;
  updated_at: string;
};

const sections: {
  id: Category;
  label: string;
  desc: string;
  icon: string;
}[] = [
  { id: "characters", label: "인물 사전", desc: "이야기에 등장하는 인물들의 정보를 관리해.", icon: "♙" },
  { id: "world", label: "세계관", desc: "이야기의 배경과 설정, 참고 이미지와 지도를 정리해.", icon: "◇" },
  { id: "foreshadowing", label: "복선 관리", desc: "이야기에 심어 둔 복선과 회수 과정을 추적해.", icon: "⌕" },
  { id: "events", label: "사건 연표", desc: "작품 속 사건을 시간의 흐름에 따라 정리해.", icon: "◷" },
  { id: "ideas", label: "아이디어 보관함", desc: "떠오른 소재와 장면을 분류하고 발전시켜.", icon: "✧" }
];

function DrawingBoard({
  initialUrl,
  onSave,
}: {
  initialUrl?: string;
  onSave: (blob: Blob) => Promise<void>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [color, setColor] = useState("#292820");
  const [width, setWidth] = useState(3);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (initialUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = initialUrl;
    }
  }, [initialUrl]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawing.current = true;
    canvas.setPointerCapture(e.pointerId);
    const p = point(e);

    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
  }

  function draw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function stopDraw() {
    drawing.current = false;
  }

  function clearBoard() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  async function saveBoard() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setSaving(true);
    canvas.toBlob(async blob => {
      if (blob) await onSave(blob);
      setSaving(false);
    }, "image/png");
  }

  return (
    <div className="drawingPanel">
      <div className="drawingToolbar">
        <div className="drawingTools">
          {["#292820", "#b74e43", "#4775a5", "#64835b", "#d2a044", "#ffffff"].map(c => (
            <button
              key={c}
              className={`colorDot ${color === c ? "selected" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`${c} 색상`}
            />
          ))}
        </div>

        <label className="brushControl">
          굵기
          <input
            type="range"
            min="1"
            max="18"
            value={width}
            onChange={e => setWidth(Number(e.target.value))}
          />
        </label>

        <button className="ghost" onClick={clearBoard}>전체 지우기</button>
        <button className="primary" onClick={saveBoard} disabled={saving}>
          {saving ? "저장 중..." : "그림 저장"}
        </button>
      </div>

      <canvas
        ref={canvasRef}
        className="drawingCanvas"
        width={900}
        height={520}
        onPointerDown={startDraw}
        onPointerMove={draw}
        onPointerUp={stopDraw}
        onPointerCancel={stopDraw}
        onPointerLeave={stopDraw}
      />

      <p className="muted drawingHint">
        마우스나 손가락으로 자유롭게 그릴 수 있어. 그림은 저장 버튼을 눌러 보관해 줘.
      </p>
    </div>
  );
}

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");

  const [works, setWorks] = useState<Work[]>([]);
  const [selected, setSelected] = useState<Work | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapter, setChapter] = useState<Chapter | null>(null);

  const [active, setActive] = useState<Category | "manuscript">("manuscript");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entry, setEntry] = useState<Entry | null>(null);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("전체");
  const [saveStatus, setSaveStatus] = useState("저장된 상태");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadWorks();
  }, [session]);

  useEffect(() => {
    if (!chapter) return;

    setSaveStatus("변경 사항 저장 대기 중");

    const timer = window.setTimeout(async () => {
      setSaveStatus("자동 저장 중...");

      const { error } = await supabase
        .from("chapters")
        .update({
          title: chapter.title,
          content: chapter.content,
          updated_at: new Date().toISOString()
        })
        .eq("id", chapter.id);

      if (error) {
        setSaveStatus("자동 저장 실패");
        setMessage(error.message);
      } else {
        setSaveStatus("자동 저장 완료");
        setChapters(prev => prev.map(c => c.id === chapter.id ? chapter : c));
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [chapter?.id, chapter?.title, chapter?.content]);

  async function auth() {
    setBusy(true);
    setMessage("");

    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    setBusy(false);

    if (result.error) setMessage(result.error.message);
    else if (mode === "signup") {
      setMessage("가입 요청이 완료됐어. 이메일 인증이 필요하면 메일함을 확인해 줘.");
    }
  }

  async function loadWorks() {
    const { data, error } = await supabase
      .from("works")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) setMessage(error.message);
    else setWorks(data ?? []);
  }

  async function addWork() {
    const title = window.prompt("새 작품 제목을 입력해 줘.");
    if (!title?.trim()) return;

    const { error } = await supabase
      .from("works")
      .insert({ title: title.trim(), description: "" });

    if (error) setMessage(error.message);
    else loadWorks();
  }

  async function deleteWork(w: Work) {
    if (!window.confirm(`'${w.title}' 작품과 모든 원고 및 설정을 삭제할까? 복구할 수 없어.`)) return;

    const { error } = await supabase.from("works").delete().eq("id", w.id);

    if (error) setMessage(error.message);
    else {
      if (selected?.id === w.id) setSelected(null);
      setMessage("작품을 삭제했어.");
      loadWorks();
    }
  }

  async function openWork(w: Work) {
    setSelected(w);
    setChapter(null);
    setEntry(null);
    setActive("manuscript");
    setMessage("");

    const [cr, er] = await Promise.all([
      supabase.from("chapters").select("*").eq("work_id", w.id).order("created_at"),
      supabase.from("studio_entries").select("*").eq("work_id", w.id).order("updated_at", { ascending: false })
    ]);

    if (cr.error) setMessage(cr.error.message);
    else setChapters(cr.data ?? []);

    if (er.error) setMessage(er.error.message);
    else setEntries((er.data ?? []) as Entry[]);
  }

  async function addChapter() {
    if (!selected) return;

    const { data, error } = await supabase
      .from("chapters")
      .insert({ work_id: selected.id, title: "새로운 화", content: "" })
      .select()
      .single();

    if (error) setMessage(error.message);
    else {
      setChapters(prev => [...prev, data]);
      setChapter(data);
    }
  }

  async function saveChapter() {
    if (!chapter) return;
    setBusy(true);

    const { error } = await supabase
      .from("chapters")
      .update({
        title: chapter.title,
        content: chapter.content,
        updated_at: new Date().toISOString()
      })
      .eq("id", chapter.id);

    setBusy(false);
    setSaveStatus(error ? "저장 실패" : "저장 완료");
    setMessage(error ? error.message : "원고를 저장했어.");

    if (!error) setChapters(prev => prev.map(c => c.id === chapter.id ? chapter : c));
  }

  async function deleteChapter(c: Chapter) {
    if (!window.confirm(`'${c.title}' 원고를 삭제할까?`)) return;

    const { error } = await supabase.from("chapters").delete().eq("id", c.id);

    if (error) setMessage(error.message);
    else {
      setChapters(prev => prev.filter(x => x.id !== c.id));
      if (chapter?.id === c.id) setChapter(null);
      setMessage("원고를 삭제했어.");
    }
  }

  async function addEntry(category: Category) {
    if (!selected) return;

    const label = sections.find(s => s.id === category)?.label ?? "항목";

    const { data, error } = await supabase
      .from("studio_entries")
      .insert({
        work_id: selected.id,
        category,
        title: category === "characters" ? "새로운 인물" :
          category === "world" ? "새로운 설정" :
          category === "events" ? "새로운 사건" :
          category === "foreshadowing" ? "새로운 복선" : "새로운 아이디어",
        content: "",
        status: category === "foreshadowing" ? "미회수" :
          category === "ideas" ? "미정" : "",
        metadata: {}
      })
      .select()
      .single();

    if (error) setMessage(`항목 생성 실패: ${error.message}`);
    else {
      setEntries(prev => [data as Entry, ...prev]);
      setEntry(data as Entry);
      setMessage(`${label} 항목을 추가했어.`);
    }
  }

  function updateMeta(key: string, value: string) {
    if (!entry) return;
    setEntry({
      ...entry,
      metadata: { ...(entry.metadata ?? {}), [key]: value }
    });
  }

  async function saveEntry() {
    if (!entry) return;
    setBusy(true);

    const { error } = await supabase
      .from("studio_entries")
      .update({
        title: entry.title,
        content: entry.content,
        status: entry.status,
        event_date: entry.event_date || null,
        chapter_id: entry.chapter_id || null,
        image_url: entry.image_url || null,
        metadata: entry.metadata ?? {},
        updated_at: new Date().toISOString()
      })
      .eq("id", entry.id);

    setBusy(false);

    if (error) setMessage(`저장 실패: ${error.message}`);
    else {
      setEntries(prev => prev.map(e => e.id === entry.id ? entry : e));
      setMessage("저장했어.");
    }
  }

  async function deleteEntry(e: Entry) {
    if (!window.confirm(`'${e.title}' 항목을 삭제할까?`)) return;

    const { error } = await supabase.from("studio_entries").delete().eq("id", e.id);

    if (error) setMessage(error.message);
    else {
      setEntries(prev => prev.filter(x => x.id !== e.id));
      if (entry?.id === e.id) setEntry(null);
      setMessage("항목을 삭제했어.");
    }
  }

  async function uploadImage(file?: File) {
    if (!file || !entry || !session?.user?.id || !selected) return;

    if (!file.type.startsWith("image/")) {
      setMessage("이미지 파일만 올릴 수 있어.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setMessage("이미지는 8MB 이하로 올려 줘.");
      return;
    }

    setBusy(true);

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${session.user.id}/${selected.id}/${entry.id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("munjang-assets")
      .upload(path, file, { upsert: true });

    if (uploadError) {
      setBusy(false);
      setMessage(`이미지 업로드 실패: ${uploadError.message}`);
      return;
    }

    const { data } = supabase.storage.from("munjang-assets").getPublicUrl(path);
    const imageUrl = data.publicUrl;

    const { error } = await supabase
      .from("studio_entries")
      .update({ image_url: imageUrl, updated_at: new Date().toISOString() })
      .eq("id", entry.id);

    setBusy(false);

    if (error) setMessage(error.message);
    else {
      const updated = { ...entry, image_url: imageUrl };
      setEntry(updated);
      setEntries(prev => prev.map(e => e.id === entry.id ? updated : e));
      setMessage("이미지를 저장했어.");
    }
  }

  async function saveDrawing(blob: Blob) {
    if (!entry || !selected || !session?.user?.id) return;

    const path = `${session.user.id}/${selected.id}/${entry.id}/drawing-${Date.now()}.png`;

    const { error: uploadError } = await supabase.storage
      .from("munjang-assets")
      .upload(path, blob, { contentType: "image/png", upsert: true });

    if (uploadError) {
      setMessage(`그림 저장 실패: ${uploadError.message}`);
      return;
    }

    const { data } = supabase.storage.from("munjang-assets").getPublicUrl(path);
    const metadata = { ...(entry.metadata ?? {}), canvas_url: data.publicUrl };

    const { error } = await supabase
      .from("studio_entries")
      .update({ metadata, updated_at: new Date().toISOString() })
      .eq("id", entry.id);

    if (error) setMessage(error.message);
    else {
      const updated = { ...entry, metadata };
      setEntry(updated);
      setEntries(prev => prev.map(e => e.id === entry.id ? updated : e));
      setMessage("그림을 저장했어.");
    }
  }

  const count = useMemo(
    () => chapter?.content.replace(/\s/g, "").length ?? 0,
    [chapter?.content]
  );

  const totalCount = useMemo(
    () => chapters.reduce((sum, c) => sum + (
      c.id === chapter?.id ? chapter.content : c.content
    ).replace(/\s/g, "").length, 0),
    [chapters, chapter?.id, chapter?.content]
  );

  const section = sections.find(s => s.id === active);

  const shown = entries.filter(e => {
    if (e.category !== active) return false;

    const text = `${e.title} ${e.content} ${JSON.stringify(e.metadata ?? {})}`.toLowerCase();
    if (!text.includes(search.toLowerCase())) return false;

    if (filter !== "전체") {
      if (active === "foreshadowing" && (e.status || "미회수") !== filter) return false;
      if (active === "ideas" && (e.status || "미정") !== filter) return false;
    }

    return true;
  }).sort((a, b) => {
    if (active === "events") {
      return (a.event_date || "9999").localeCompare(b.event_date || "9999");
    }
    return b.updated_at.localeCompare(a.updated_at);
  });

  const inputField = (label: string, key: string, placeholder = "") => (
    <label className="fieldLabel" key={key}>
      {label}
      <input
        value={entry?.metadata?.[key] ?? ""}
        onChange={e => updateMeta(key, e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );

  const textField = (label: string, key: string, placeholder = "") => (
    <label className="fieldLabel" key={key}>
      {label}
      <textarea
        className="metaTextarea"
        value={entry?.metadata?.[key] ?? ""}
        onChange={e => updateMeta(key, e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );

  if (!session) {
    return (
      <main className="authWrap">
        <section className="authCard">
          <div className="brandMark">문장<span>.</span></div>
          <p className="muted">나만의 소설 작업실</p>
          <h1>{mode === "login" ? "다시 만나서 반가워." : "작업실을 시작해 보자."}</h1>

          <label>이메일
            <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="이메일 주소" />
          </label>

          <label>비밀번호
            <input value={password} onChange={e => setPassword(e.target.value)} type="password" placeholder="비밀번호" />
          </label>

          <button className="primary full" disabled={busy || !email || !password} onClick={auth}>
            {busy ? "처리 중..." : mode === "login" ? "로그인" : "회원가입"}
          </button>

          <button className="linkBtn" onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setMessage("");
          }}>
            {mode === "login" ? "처음이야? 회원가입" : "이미 계정이 있어? 로그인"}
          </button>

          {message && <p className="notice">{message}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="appShell">
      <aside className="sidebar">
        <div className="brandMark">문장<span>.</span></div>
        <p className="sideCaption">YOUR WRITING SPACE</p>

        <button className={`sideItem ${!selected ? "active" : ""}`} onClick={() => {
          setSelected(null);
          setChapter(null);
          setEntry(null);
        }}>
          ▤　내 작품
        </button>

        {selected && (
          <nav className="sideNav">
            <p className="navCaption">작품 관리</p>
            <button className={`navItem ${active === "manuscript" ? "chosen" : ""}`} onClick={() => {
              setActive("manuscript");
              setEntry(null);
            }}>✎　원고</button>

            {sections.map(s => (
              <button key={s.id} className={`navItem ${active === s.id ? "chosen" : ""}`} onClick={() => {
                setActive(s.id);
                setChapter(null);
                setEntry(null);
                setSearch("");
                setFilter("전체");
              }}>
                {s.icon}　{s.label}
              </button>
            ))}
          </nav>
        )}

        <div className="sideBottom">
          <span>{session.user.email}</span>
          <button className="linkBtn" onClick={() => supabase.auth.signOut()}>로그아웃</button>
        </div>
      </aside>

      <section className="mainPanel">
        <header className="topbar">
          <div>
            <p className="eyebrow">WRITING STUDIO</p>
            <h1>{selected ? selected.title : "나의 작업실"}</h1>
            {selected && (
              <p className="topDescription">
                {chapters.length}화 · 전체 {totalCount.toLocaleString()}자 (공백 제외)
              </p>
            )}
          </div>

          {selected && (
            <button className="ghost" onClick={() => {
              setSelected(null);
              setChapter(null);
              setEntry(null);
            }}>← 작품 목록</button>
          )}
        </header>

        {message && (
          <div className="notice">
            {message}
            <button className="noticeClose" onClick={() => setMessage("")}>닫기</button>
          </div>
        )}

        {!selected ? (
          <>
            <div className="sectionHead">
              <div>
                <h2>내 작품</h2>
                <p className="muted">이야기의 시작을 이곳에 모아 둬.</p>
              </div>
              <button className="primary" onClick={addWork}>＋ 새 작품</button>
            </div>

            {works.length ? (
              <div className="workGrid">
                {works.map(w => (
                  <article className="workCard" key={w.id}>
                    <button className="workOpen" onClick={() => openWork(w)}>
                      <span className="cardIcon">✦</span>
                      <strong>{w.title}</strong>
                      <small>{w.description || "아직 작품 소개가 없어."}</small>
                      <em>마지막 수정 {new Date(w.updated_at).toLocaleDateString("ko-KR")}</em>
                    </button>
                    <button className="deleteText" onClick={() => deleteWork(w)}>작품 삭제</button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty">
                <div>✧</div>
                <h3>아직 작품이 없어.</h3>
                <p>첫 작품을 만들고 이야기를 시작해 봐.</p>
                <button className="primary" onClick={addWork}>첫 작품 만들기</button>
              </div>
            )}
          </>
        ) : active === "manuscript" ? (
          <div className="editorLayout">
            <div className="chapterList">
              <div className="sectionHead">
                <h2>원고 목록</h2>
                <button className="smallAdd" onClick={addChapter}>＋ 화 추가</button>
              </div>

              {chapters.map(c => (
                <div className={`chapterRow ${chapter?.id === c.id ? "chosen" : ""}`} key={c.id}>
                  <button className="chapterItem" onClick={() => setChapter(c)}>{c.title}</button>
                  <button className="miniDelete" title="원고 삭제" onClick={() => deleteChapter(c)}>×</button>
                </div>
              ))}

              {!chapters.length && <p className="muted">아직 작성한 화가 없어.</p>}
            </div>

            <div className="editor">
              {chapter ? (
                <>
                  <input className="titleInput" value={chapter.title} onChange={e => setChapter({ ...chapter, title: e.target.value })} />
                  <textarea
                    lang="ko"
                    spellCheck={false}
                    value={chapter.content}
                    onChange={e => setChapter({ ...chapter, content: e.target.value })}
                    placeholder="이야기를 시작해 봐."
                  />
                  <div className="editorFoot">
                    <span>{count.toLocaleString()}자 · 공백 제외 · {saveStatus}</span>
                    <div className="actionRow">
                      <button className="danger" onClick={() => deleteChapter(chapter)}>삭제</button>
                      <button className="primary" onClick={saveChapter} disabled={busy}>{busy ? "저장 중..." : "저장하기"}</button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty"><div>✎</div><h3>원고를 선택하거나 새 화를 만들어 줘.</h3></div>
              )}
            </div>
          </div>
        ) : (
          <div className="libraryLayout">
            <div className="sectionHead">
              <div>
                <p className="eyebrow">{selected.title} / WORKSPACE</p>
                <h2>{section?.icon}　{section?.label}</h2>
                <p className="muted">{section?.desc}</p>
              </div>
              <button className="primary" onClick={() => addEntry(active)}>＋ 새 항목</button>
            </div>

            <div className="libraryControls">
              <input className="searchInput" value={search} onChange={e => setSearch(e.target.value)} placeholder="제목, 내용, 태그 검색..." />

              {(active === "foreshadowing" || active === "ideas") && (
                <select className="filterSelect" value={filter} onChange={e => setFilter(e.target.value)}>
                  {(active === "foreshadowing"
                    ? ["전체", "미회수", "회수 완료", "보류"]
                    : ["전체", "미정", "구상 중", "사용 예정", "사용 완료", "보류"]
                  ).map(v => <option key={v}>{v}</option>)}
                </select>
              )}
            </div>

            <div className="libraryGrid">
              <div className="entryList">
                <div className="listSummary">
                  <span>전체 {shown.length}개</span>
                  {active === "events" && <span>날짜순 정렬</span>}
                </div>

                {shown.map(e => (
                  <button key={e.id} className={`entryCard ${entry?.id === e.id ? "chosen" : ""}`} onClick={() => setEntry(e)}>
                    {e.image_url && active === "characters" && <img className="entryThumb" src={e.image_url} alt="" />}
                    <div className="entryCardText">
                      <strong>{e.title}</strong>
                      <small>
                        {active === "foreshadowing" ? e.status || "미회수" :
                          active === "ideas" ? e.status || "미정" :
                          e.content.slice(0, 65) || "내용 없음"}
                      </small>
                      {active === "events" && <em>{e.event_date || "날짜 미정"}</em>}
                      {active === "ideas" && e.metadata?.priority && <em>중요도: {e.metadata.priority}</em>}
                    </div>
                  </button>
                ))}

                {!shown.length && (
                  <div className="emptyHint">
                    <span className="emptyIcon">{section?.icon}</span>
                    <strong>아직 항목이 없어.</strong>
                    <p>새 항목을 추가해서 정리해 봐.</p>
                  </div>
                )}
              </div>

              <div className="entryEditor">
                {entry ? (
                  <>
                    <div className="entryEditorHead">
                      <span className="eyebrow">{section?.label} DETAIL</span>
                      <button className="danger" onClick={() => deleteEntry(entry)}>삭제</button>
                    </div>

                    <input className="titleInput" value={entry.title} onChange={e => setEntry({ ...entry, title: e.target.value })} />

                    {active === "characters" && (
                      <div className="specialEditor">
                        <div className="profileImageArea">
                          {entry.image_url ? (
                            <img src={entry.image_url} alt="인물 사진" className="profileImage" />
                          ) : (
                            <div className="profilePlaceholder">♙<span>인물 사진</span></div>
                          )}
                          <label className="uploadButton">
                            {busy ? "업로드 중..." : "사진 올리기"}
                            <input type="file" accept="image/*" disabled={busy} onChange={e => uploadImage(e.target.files?.[0])} />
                          </label>
                        </div>

                        <div className="metaGrid">
                          {inputField("나이", "age", "예: 24세")}
                          {inputField("직업 / 역할", "role", "예: 왕국의 기사")}
                          {inputField("성격", "personality", "성격과 특징")}
                          {inputField("외모", "appearance", "외형적 특징")}
                          {inputField("목표", "goal", "인물이 원하는 것")}
                          {textField("인물 관계", "relationships", "다른 등장인물과의 관계")}
                        </div>
                      </div>
                    )}

                    {active === "world" && (
                      <div className="specialEditor">
                        <h3 className="subHeading">세계관 참고 이미지</h3>
                        {entry.image_url ? (
                          <img src={entry.image_url} className="worldImage" alt="세계관 참고 이미지" />
                        ) : (
                          <div className="worldImagePlaceholder">이미지를 올려 세계관의 분위기를 기록해 봐.</div>
                        )}

                        <label className="uploadButton">
                          이미지 업로드
                          <input type="file" accept="image/*" disabled={busy} onChange={e => uploadImage(e.target.files?.[0])} />
                        </label>

                        <div className="metaGrid">
                          {inputField("설정 종류", "worldType", "국가, 종족, 장소, 조직 등")}
                          {inputField("위치 / 지역", "location", "지역이나 위치")}
                          {textField("역사", "history", "이 설정의 역사")}
                          {textField("규칙과 특징", "rules", "마법, 기술, 사회 규칙 등")}
                        </div>

                        <div className="drawingSection">
                          <div>
                            <h3 className="subHeading">세계관 그림판</h3>
                            <p className="muted">지도, 건물 구조, 관계도, 아이디어 스케치 등을 그려 봐.</p>
                          </div>
                          <DrawingBoard key={entry.id} initialUrl={entry.metadata?.canvas_url} onSave={saveDrawing} />
                        </div>
                      </div>
                    )}

                    {active === "foreshadowing" && (
                      <div className="specialEditor">
                        <div className="metaGrid">
                          <label className="fieldLabel">
                            회수 상태
                            <select value={entry.status || "미회수"} onChange={e => setEntry({ ...entry, status: e.target.value })}>
                              <option>미회수</option>
                              <option>회수 완료</option>
                              <option>보류</option>
                            </select>
                          </label>

                          <label className="fieldLabel">
                            복선을 심은 회차
                            <select value={entry.metadata?.plantedChapter ?? entry.chapter_id ?? ""} onChange={e => updateMeta("plantedChapter", e.target.value)}>
                              <option value="">선택 안 함</option>
                              {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                            </select>
                          </label>

                          <label className="fieldLabel">
                            회수 예정 회차
                            <select value={entry.metadata?.recoveryChapter ?? ""} onChange={e => updateMeta("recoveryChapter", e.target.value)}>
                              <option value="">미정</option>
                              {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                            </select>
                          </label>
                        </div>
                        <div className="guidePanel">
                          <strong>복선 관리 메모</strong>
                          <p>독자에게 보여 준 단서, 실제 의미, 회수할 때 필요한 정보 등을 정리해 둬.</p>
                        </div>
                      </div>
                    )}

                    {active === "events" && (
                      <div className="specialEditor">
                        <div className="metaGrid">
                          <label className="fieldLabel">
                            사건 발생 날짜
                            <input type="date" value={entry.event_date ?? ""} onChange={e => setEntry({ ...entry, event_date: e.target.value })} />
                          </label>
                          <label className="fieldLabel">
                            연결 회차
                            <select value={entry.chapter_id ?? ""} onChange={e => setEntry({ ...entry, chapter_id: e.target.value || null })}>
                              <option value="">연결 안 함</option>
                              {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                            </select>
                          </label>
                          {inputField("발생 장소", "eventLocation", "사건이 발생한 장소")}
                          {inputField("관련 인물", "participants", "등장인물 이름")}
                        </div>
                        <div className="guidePanel">
                          <strong>시간순 사건 관리</strong>
                          <p>사건 날짜를 지정하면 목록이 자동으로 시간순 정렬돼.</p>
                        </div>
                      </div>
                    )}

                    {active === "ideas" && (
                      <div className="specialEditor">
                        <div className="metaGrid">
                          <label className="fieldLabel">
                            아이디어 종류
                            <select value={entry.metadata?.ideaType ?? "장면"} onChange={e => updateMeta("ideaType", e.target.value)}>
                              <option>장면</option>
                              <option>대사</option>
                              <option>인물</option>
                              <option>설정</option>
                              <option>전개</option>
                              <option>소재</option>
                              <option>기타</option>
                            </select>
                          </label>
                          <label className="fieldLabel">
                            중요도
                            <select value={entry.metadata?.priority ?? "보통"} onChange={e => updateMeta("priority", e.target.value)}>
                              <option>낮음</option>
                              <option>보통</option>
                              <option>높음</option>
                              <option>매우 높음</option>
                            </select>
                          </label>
                          <label className="fieldLabel">
                            진행 상태
                            <select value={entry.status || "미정"} onChange={e => setEntry({ ...entry, status: e.target.value })}>
                              <option>미정</option>
                              <option>구상 중</option>
                              <option>사용 예정</option>
                              <option>사용 완료</option>
                              <option>보류</option>
                            </select>
                          </label>
                          {inputField("태그", "tags", "예: 반전, 전투, 결말")}
                        </div>
                      </div>
                    )}

                    <label className="fieldLabel contentLabel">
                      {active === "characters" ? "인물 상세 설명" :
                        active === "world" ? "세계관 상세 설명" :
                        active === "foreshadowing" ? "복선 내용 및 회수 계획" :
                        active === "events" ? "사건의 전개와 결과" : "아이디어 상세 내용"}
                      <textarea
                        className="entryTextarea"
                        value={entry.content}
                        onChange={e => setEntry({ ...entry, content: e.target.value })}
                        placeholder="내용을 자유롭게 기록해 줘."
                      />
                    </label>

                    <div className="editorFoot">
                      <span>마지막 수정 {new Date(entry.updated_at).toLocaleDateString("ko-KR")}</span>
                      <button className="primary" onClick={saveEntry} disabled={busy}>
                        {busy ? "저장 중..." : "변경 사항 저장"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="empty">
                    <div>{section?.icon}</div>
                    <h3>항목을 선택하거나 새로 만들어 줘.</h3>
                    <p>각 항목을 선택하면 전용 관리 화면이 열려.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
