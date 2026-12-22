// Colours for the code of the docs page, applied once on the server.

export const esc = (value: unknown) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type Lang = "json" | "shell" | "js" | "python" | "http";

// Each alternative is one named group; the name is the CSS class.
const RULES: Record<Lang, RegExp> = {
  json: /(?<k>"(?:\\.|[^"\\])*"(?=\s*:))|(?<s>"(?:\\.|[^"\\])*")|(?<l>\b(?:true|false|null)\b)|(?<n>-?\b\d+(?:\.\d+)?\b)/g,
  shell: /(?<s>"[^"]*")|(?<f>^curl\b)|(?<k>(?<=\s)-\w\b)/gm,
  js: /(?<c>(?<=^|\s)\/\/.*$)|(?<s>"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(?<w>\b(?:const|let|await|async|function|return|new|if|for|of|do|while|throw|import|from|null)\b)|(?<f>\b\w+(?=\())|(?<n>\b\d+\b)/gm,
  python: /(?<c>#.*$)|(?<s>f?"(?:\\.|[^"\\\n])*")|(?<w>\b(?:import|as|from|def|for|in|if|not|and|or|continue|raise|return|while|else|break|with|True|False|None)\b)|(?<f>\b\w+(?=\())|(?<n>\b\d+\b)/gm,
  http: /(?<k>^[\w-]+(?=:))/gm
};

export function highlight(source: string, lang: Lang): string {
  let html = "";
  let at = 0;
  for (const match of source.matchAll(RULES[lang])) {
    const kind = Object.entries(match.groups!).find(([, text]) => text)?.[0];
    if (!kind) continue;
    html += `${esc(source.slice(at, match.index))}<i class="${kind}">${esc(match[0])}</i>`;
    at = match.index + match[0].length;
  }
  return html + esc(source.slice(at));
}
