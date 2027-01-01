
"use client";

import { useEffect, useMemo, useState } from "react";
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

type Entry = {
  id: string;
  work_id: string;
  category: Category;
  title: string;
  content: string;
  status: string | null;
  event_date: string | null;
  chapter_id: string | null;
  created_at: string;
  updated_at: string;
};

const sections: {
  id: Category;
  label: string;
  desc: string;
  placeholder: string;
}[] = [
  {
    id: "characters",
    label: "인물 사전",
    desc: "등장인물의 성격과 과거, 능력 등을 정리해 둬.",
    placeholder: "외모, 성격, 능력, 과거, 목표, 말투 등을 자유롭게 기록해."
  },
  {
    id: "world",
    label: "세계관",
    desc: "장소와 세력, 종족, 규칙 등 이야기의 배경을 정리해.",
    placeholder: "장소의 특징, 역사, 문화, 세력 관계, 세계의 규칙 등을 기록해."
  },
  {
    id: "events",
    label: "사건 연표",
    desc: "작품 속 주요 사건을 시간순으로 기록해.",
    placeholder: "사건의 원인, 진행, 결과와 관련 인물을 기록해."
  },
  {
    id: "foreshadowing",
    label: "복선 관리",
    desc: "심어 둔 복선과 회수 여부를 관리해.",
    placeholder: "복선을 심은 이유, 독자에게 보이는 단서, 회수할 계획 등을 기록해."
  },
  {
    id: "ideas",
    label: "아이디어 보관함",
    desc: "언젠가 쓸 만한 설정과 장면을 모아 둬.",
    placeholder: "떠오른 장면, 대사, 설정, 소재 등을 적어 둬."
  }
];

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
  const [saveStatus, setSaveStatus] = useState("저장된 상태");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
    });

    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadWorks();
  }, [session]);

  // 원고 자동 저장: 입력이 멈춘 뒤 1.5초 후 저장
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
        setMessage(`자동 저장 실패: ${error.message}`);
      } else {
        setSaveStatus("자동 저장 완료");

        setChapters(prev =>
          prev.map(c =>
            c.id === chapter.id
              ? { ...chapter, updated_at: new Date().toISOString() }
              : c
          )
        );
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [chapter?.id, chapter?.title, chapter?.content]);

  async function auth() {
    setBusy(true);
    setMessage("");

    const r =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

    setBusy(false);

    if (r.error) {
      setMessage(r.error.message);
    } else if (mode === "signup") {
      setMessage("가입 요청이 완료됐어. 이메일 인증이 필요하면 메일함을 확인해 줘.");
    }
  }

  async function loadWorks() {
    const { data, error } = await supabase
      .from("works")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) setMessage(`작품 목록 오류: ${error.message}`);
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
    if (
      !window.confirm(
        `'${w.title}' 작품과 그 안의 모든 원고·설정을 삭제할까?\n삭제한 데이터는 복구할 수 없어.`
      )
    ) return;

    const { error } = await supabase
      .from("works")
      .delete()
      .eq("id", w.id);

    if (error) {
      setMessage(`삭제 실패: ${error.message}`);
    } else {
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
      supabase
        .from("chapters")
        .select("*")
        .eq("work_id", w.id)
        .order("created_at"),

      supabase
        .from("studio_entries")
        .select("*")
        .eq("work_id", w.id)
        .order("updated_at", { ascending: false })
    ]);

    if (cr.error) setMessage(`원고 불러오기 오류: ${cr.error.message}`);
    else setChapters(cr.data ?? []);

    if (er.error) setMessage(`설정 불러오기 오류: ${er.error.message}`);
    else setEntries(er.data ?? []);
  }

  async function addChapter() {
    if (!selected) return;

    const { data, error } = await supabase
      .from("chapters")
      .insert({
        work_id: selected.id,
        title: "새로운 화",
        content: ""
      })
      .select()
      .single();

    if (error) setMessage(error.message);
    else {
      setChapters([...chapters, data]);
      setChapter(data);
    }
  }

  async function saveChapter() {
    if (!chapter) return;

    setBusy(true);
    setSaveStatus("저장 중...");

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

    setMessage(
      error ? `저장 실패: ${error.message}` : "원고를 저장했어."
    );

    if (!error) {
      setChapters(
        chapters.map(c => c.id === chapter.id ? chapter : c)
      );
    }
  }

  async function deleteChapter(c: Chapter) {
    if (!window.confirm(`'${c.title}' 원고를 삭제할까? 복구할 수 없어.`)) return;

    const { error } = await supabase
      .from("chapters")
      .delete()
      .eq("id", c.id);

    if (error) {
      setMessage(`삭제 실패: ${error.message}`);
    } else {
      setChapters(chapters.filter(x => x.id !== c.id));

      if (chapter?.id === c.id) setChapter(null);

      setMessage("원고를 삭제했어.");
    }
  }

  async function addEntry(category: Category) {
    if (!selected) return;

    const label =
      sections.find(s => s.id === category)?.label ?? "항목";

    const { data, error } = await supabase
      .from("studio_entries")
      .insert({
        work_id: selected.id,
        category,
        title: `새 ${label} 항목`,
        content: "",
        status: category === "foreshadowing" ? "미회수" : ""
      })
      .select()
      .single();

    if (error) {
      setMessage(`항목 생성 실패: ${error.message}`);
    } else {
      setEntries([data, ...entries]);
      setEntry(data);
    }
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
        updated_at: new Date().toISOString()
      })
      .eq("id", entry.id);

    setBusy(false);

    setMessage(
      error ? `저장 실패: ${error.message}` : "저장했어."
    );

    if (!error) {
      setEntries(entries.map(e => e.id === entry.id ? entry : e));
    }
  }

  async function deleteEntry(e: Entry) {
    if (!window.confirm(`'${e.title}' 항목을 삭제할까?`)) return;

    const { error } = await supabase
      .from("studio_entries")
      .delete()
      .eq("id", e.id);

    if (error) {
      setMessage(`삭제 실패: ${error.message}`);
    } else {
      setEntries(entries.filter(x => x.id !== e.id));

      if (entry?.id === e.id) setEntry(null);

      setMessage("항목을 삭제했어.");
    }
  }

  const count = useMemo(
    () => chapter?.content.replace(/\s/g, "").length ?? 0,
    [chapter?.content]
  );

  const totalCount = useMemo(
    () =>
      chapters.reduce(
        (sum, c) =>
          sum +
          (
            c.id === chapter?.id
              ? chapter?.content ?? ""
              : c.content
          ).replace(/\s/g, "").length,
        0
      ),
    [chapters, chapter?.id, chapter?.content]
  );

  const section = sections.find(s => s.id === active);

  const shown = entries.filter(
    e =>
      e.category === active &&
      `${e.title} ${e.content}`.toLowerCase().includes(search.toLowerCase())
  );

  if (!session) {
    return (
      <main className="authWrap">
        <section className="authCard">
          <div className="brandMark">문장<span>.</span></div>
          <p className="muted">나만의 소설 작업실</p>

          <h1>
            {mode === "login"
              ? "다시 만나서 반가워."
              : "작업실을 시작해 보자."}
          </h1>

          <label>
            이메일
            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              placeholder="이메일 주소"
            />
          </label>

          <label>
            비밀번호
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              placeholder="비밀번호"
            />
          </label>

          <button
            className="primary full"
            disabled={busy || !email || !password}
            onClick={auth}
          >
            {busy
              ? "처리 중..."
              : mode === "login"
                ? "로그인"
                : "회원가입"}
          </button>

          <button
            className="linkBtn"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setMessage("");
            }}
          >
            {mode === "login"
              ? "처음이야? 회원가입"
              : "이미 계정이 있어? 로그인"}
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

        <button
          className={`sideItem ${!selected ? "active" : ""}`}
          onClick={() => {
            setSelected(null);
            setChapter(null);
            setEntry(null);
          }}
        >
          ▤　내 작품
        </button>

        {selected && (
          <nav className="sideNav">
            <p className="navCaption">작품 관리</p>

            <button
              className={`navItem ${active === "manuscript" ? "chosen" : ""}`}
              onClick={() => {
                setActive("manuscript");
                setEntry(null);
              }}
            >
              ✎　원고
            </button>

            {sections.map(s => (
              <button
                key={s.id}
                className={`navItem ${active === s.id ? "chosen" : ""}`}
                onClick={() => {
                  setActive(s.id);
                  setChapter(null);
                  setEntry(null);
                  setSearch("");
                }}
              >
                {s.label}
              </button>
            ))}
          </nav>
        )}

        <div className="sideBottom">
          <span>{session.user.email}</span>
          <button
            className="linkBtn"
            onClick={() => supabase.auth.signOut()}
          >
            로그아웃
          </button>
        </div>
      </aside>

      <section className="mainPanel">
        <header className="topbar">
          <div>
            <p className="eyebrow">WRITING STUDIO</p>
            <h1>{selected ? selected.title : "나의 작업실"}</h1>

            {selected && (
              <p
                style={{
                  margin: "7px 0 0",
                  fontSize: 12,
                  color: "var(--muted)"
                }}
              >
                {chapters.length}화 · 전체 {totalCount.toLocaleString()}자(공백 제외)
              </p>
            )}
          </div>

          {selected && (
            <button
              className="ghost"
              onClick={() => {
                setSelected(null);
                setChapter(null);
                setEntry(null);
              }}
            >
              ← 작품 목록
            </button>
          )}
        </header>

        {message && (
          <div className="notice">
            {message}
            <button onClick={() => setMessage("")}>닫기</button>
          </div>
        )}

        {!selected ? (
          <>
            <div className="sectionHead">
              <div>
                <h2>내 작품</h2>
                <p className="muted">
                  이야기의 시작을 이곳에 모아 둬.
                </p>
              </div>

              <button className="primary" onClick={addWork}>
                ＋ 새 작품
              </button>
            </div>

            {works.length ? (
              <div className="workGrid">
                {works.map(w => (
                  <article className="workCard" key={w.id}>
                    <button
                      className="workOpen"
                      onClick={() => openWork(w)}
                    >
                      <span className="cardIcon">✦</span>
                      <strong>{w.title}</strong>
                      <small>
                        {w.description || "아직 작품 소개가 없어."}
                      </small>
                      <em>
                        마지막 수정{" "}
                        {new Date(w.updated_at).toLocaleDateString("ko-KR")}
                      </em>
                    </button>

                    <button
                      className="deleteText"
                      onClick={() => deleteWork(w)}
                    >
                      작품 삭제
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty">
                <div>✧</div>
                <h3>아직 작품이 없어.</h3>
                <p>첫 작품을 만들고 이야기를 시작해 봐.</p>
                <button className="primary" onClick={addWork}>
                  첫 작품 만들기
                </button>
              </div>
            )}
          </>
        ) : active === "manuscript" ? (
          <div className="editorLayout">
            <div className="chapterList">
              <div className="sectionHead">
                <h2>원고 목록</h2>
                <button className="smallAdd" onClick={addChapter}>
                  ＋ 화 추가
                </button>
              </div>

              {chapters.map(c => (
                <div
                  className={`chapterRow ${chapter?.id === c.id ? "chosen" : ""}`}
                  key={c.id}
                >
                  <button
                    className="chapterItem"
                    onClick={() => setChapter(c)}
                  >
                    {c.title}
                  </button>

                  <button
                    className="miniDelete"
                    title="원고 삭제"
                    onClick={() => deleteChapter(c)}
                  >
                    ×
                  </button>
                </div>
              ))}

              {!chapters.length && (
                <p className="muted">아직 작성한 화가 없어.</p>
              )}
            </div>

            <div className="editor">
              {chapter ? (
                <>
                  <input
                    className="titleInput"
                    value={chapter.title}
                    onChange={e =>
                      setChapter({ ...chapter, title: e.target.value })
                    }
                  />

                  <textarea
                    lang="ko"
                    spellCheck={false}
                    value={chapter.content}
                    onChange={e =>
                      setChapter({ ...chapter, content: e.target.value })
                    }
                    placeholder="이야기를 시작해 봐."
                  />

                  <div className="editorFoot">
                    <span>
                      {count.toLocaleString()}자 · 공백 제외 · {saveStatus}
                    </span>

                    <div className="actionRow">
                      <button
                        className="danger"
                        onClick={() => deleteChapter(chapter)}
                      >
                        삭제
                      </button>

                      <button
                        className="primary"
                        onClick={saveChapter}
                        disabled={busy}
                      >
                        {busy ? "저장 중..." : "저장하기"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty">
                  <div>✎</div>
                  <h3>원고를 선택하거나 새 화를 만들어 줘.</h3>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="libraryLayout">
            <div className="sectionHead">
              <div>
                <h2>{section?.label}</h2>
                <p className="muted">{section?.desc}</p>
              </div>

              <button
                className="primary"
                onClick={() => addEntry(active)}
              >
                ＋ 추가
              </button>
            </div>

            <input
              className="searchInput"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="이 목록에서 검색하기"
            />

            <div className="libraryGrid">
              <div className="entryList">
                {shown.map(e => (
                  <button
                    key={e.id}
                    className={`entryCard ${entry?.id === e.id ? "chosen" : ""}`}
                    onClick={() => setEntry(e)}
                  >
                    <strong>{e.title}</strong>
                    <small>
                      {e.status || e.content.slice(0, 65) || "내용 없음"}
                    </small>
                    {e.event_date && <em>{e.event_date}</em>}
                  </button>
                ))}

                {!shown.length && (
                  <p className="muted emptyHint">
                    아직 항목이 없어.
                    <br />
                    새 항목을 추가해 봐.
                  </p>
                )}
              </div>

              <div className="entryEditor">
                {entry ? (
                  <>
                    <input
                      className="titleInput"
                      value={entry.title}
                      onChange={e =>
                        setEntry({ ...entry, title: e.target.value })
                      }
                    />

                    {active === "events" && (
                      <label className="fieldLabel">
                        사건 날짜
                        <input
                          type="date"
                          value={entry.event_date ?? ""}
                          onChange={e =>
                            setEntry({
                              ...entry,
                              event_date: e.target.value
                            })
                          }
                        />
                      </label>
                    )}

                    {active === "foreshadowing" && (
                      <label className="fieldLabel">
                        회수 상태
                        <select
                          value={entry.status ?? "미회수"}
                          onChange={e =>
                            setEntry({
                              ...entry,
                              status: e.target.value
                            })
                          }
                        >
                          <option>미회수</option>
                          <option>회수 완료</option>
                          <option>보류</option>
                        </select>
                      </label>
                    )}

                    {(active === "events" ||
                      active === "foreshadowing") && (
                      <label className="fieldLabel">
                        연결할 원고
                        <select
                          value={entry.chapter_id ?? ""}
                          onChange={e =>
                            setEntry({
                              ...entry,
                              chapter_id: e.target.value || null
                            })
                          }
                        >
                          <option value="">연결 안 함</option>
                          {chapters.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <textarea
                      className="entryTextarea"
                      value={entry.content}
                      onChange={e =>
                        setEntry({ ...entry, content: e.target.value })
                      }
                      placeholder={section?.placeholder}
                    />

                    <div className="editorFoot">
                      <span>수정 후 저장하기를 눌러 줘.</span>

                      <div className="actionRow">
                        <button
                          className="danger"
                          onClick={() => deleteEntry(entry)}
                        >
                          삭제
                        </button>

                        <button
                          className="primary"
                          onClick={saveEntry}
                          disabled={busy}
                        >
                          {busy ? "저장 중..." : "저장하기"}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="empty">
                    <div>✧</div>
                    <h3>항목을 선택하거나 새로 추가해 줘.</h3>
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
