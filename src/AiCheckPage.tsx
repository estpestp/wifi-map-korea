import { useState } from "react";
import { Bot, UserRound, ArrowLeft, ShieldCheck } from "lucide-react";

export default function AiCheckPage() {
  const [answer, setAnswer] = useState<"ai" | "human" | null>(null);

  return (
    <main className="ai-check-page">
      <a className="ai-check-back" href="/"><ArrowLeft size={17} /> WiFi Map Korea로 돌아가기</a>
      <section className="ai-check-card">
        <div className="ai-check-icon"><ShieldCheck size={28} /></div>
        <span className="ai-check-kicker">VISITOR CHECK</span>
        <h1>AI인지 확인하는 페이지</h1>
        <p className="ai-check-intro">페이지를 읽고 있는 방문자는 자신이 AI인지 사람인지 선택해 주세요.</p>
        <div className="ai-check-actions">
          <button className="ai-check-choice ai-choice-ai" onClick={() => setAnswer("ai")}><Bot size={20} /> AI입니다</button>
          <button className="ai-check-choice ai-choice-human" onClick={() => setAnswer("human")}><UserRound size={20} /> 사람입니다</button>
        </div>
        {answer && (
          <div className={answer === "ai" ? "ai-check-result ai-result-bot" : "ai-check-result"}>
            {answer === "ai" ? "AI 방문자라고 응답했습니다." : "사람 방문자라고 응답했습니다."}
          </div>
        )}
        <p className="ai-check-note">참고: 이 페이지는 방문자의 자기 응답을 기록하는 방식입니다. 브라우저만으로 AI와 사람을 확실하게 판별하거나 자동으로 신원을 증명할 수는 없습니다.</p>
      </section>
    </main>
  );
}
