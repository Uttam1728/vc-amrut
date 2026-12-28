import { HeaderButtons } from "./nav"
import { useEffect } from "react"
import { Viewer } from "../letter"
import chapters from "./yogi.json"

const link = (id: string) => "/yogi-gita?section=" + id

export function YogiGita() {
  const params = new URLSearchParams(location.search)
  const index = chapters.findIndex((c) => c.id === params.get("section"))
  const chapter = chapters[index]
  const title = chapter?.title ?? "યોગી ગીતા"
  useEffect(() => {
    document.title = chapter ? title + " · યોગી ગીતા" : title
  }, [chapter, title])
  return (
    <main className="mx-auto max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-20">
      <nav className="flex items-center justify-between text-sm font-medium text-saffron">
        <a
          href={chapter ? "/yogi-gita#topics" : "/"}
          onClick={(e) => {
            if (chapter && document.referrer.startsWith(location.origin + "/yogi-gita?deck=")) {
              e.preventDefault()
              history.back()
            }
          }}
        >
          ← {chapter ? "પાછા" : "હોમ"}
        </a>
        <a href={"https://www.anirdesh.com/yogi-gita/" + (chapter ? "index.php?page=" + chapter.id : "")}>અનિર્દેશ ↗</a>
        <HeaderButtons />
      </nav>
      <header className="my-8 text-center">
        <p className="mb-3 text-sm text-saffron">બ્રહ્મસ્વરૂપ યોગીજી મહારાજ</p>
        <h1 className="font-serif text-3xl font-semibold">{title}</h1>
      </header>
      {!chapter ? (
        <ol className="divide-y rounded-3xl border bg-card px-5">
          {chapters.map((c, i) => (
            <li key={c.id}>
              <a className="flex items-center gap-4 py-5 font-medium" href={link(c.id)}>
                <span className="text-sm text-saffron">{(i + 1).toLocaleString("gu-IN-u-nu-gujr")}</span>
                {c.title}
                <span className="ml-auto text-saffron">›</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <>
          <article lang="gu" className="space-y-5 font-serif text-(length:--qs) leading-[1.95] whitespace-pre-line">
            {chapter.blocks.map((b, i) =>
              b.heading ? (
                <h2 key={i} className="text-center font-semibold text-saffron">
                  {b.text}
                </h2>
              ) : (
                <p key={i}>{b.text}</p>
              ),
            )}
            {chapter.id === "patro" &&
              Array.from({ length: 15 }, (_, i) => (
                <button key={i} className="block w-full" onClick={() => window.dispatchEvent(new CustomEvent("letter", { detail: i + 1 }))}>
                  <img
                    loading="lazy"
                    width="640"
                    height="800"
                    className="w-full rounded-xl"
                    src={`/yogi-pages/${i + 1}.webp`}
                    alt={`પત્ર પાનું ${i + 1}`}
                  />
                </button>
              ))}
          </article>
          <nav className="mt-10 flex justify-between border-t pt-6 text-saffron">
            {[index - 1, index + 1].map((i) =>
              chapters[i] ? (
                <a key={i} href={link(chapters[i].id)}>
                  {i < index ? "← " : ""}
                  {chapters[i].title}
                  {i > index ? " →" : ""}
                </a>
              ) : (
                <span key={i} />
              ),
            )}
          </nav>
        </>
      )}
      <Viewer />
    </main>
  )
}
