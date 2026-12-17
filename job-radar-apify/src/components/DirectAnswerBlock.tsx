import { renderDirectAnswerHtml, type DirectAnswer } from "../lib/aeo-direct-answer.js";

// Same escaped HTML the server injects, so the visitor and the crawler
// read one question, one paragraph and the same fact rows.
export function DirectAnswerBlock({ answer }: { answer: DirectAnswer }) {
  return <div dangerouslySetInnerHTML={{ __html: renderDirectAnswerHtml(answer) }} />;
}
