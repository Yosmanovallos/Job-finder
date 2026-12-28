import { Link } from "react-router-dom";
import { JOB_TOOL_LINKS, TOOL_LINKS_HEADING, showsToolLinks } from "../lib/tool-links.js";

// Same links the server puts in the raw HTML (renderToolLinksHtml).
export default function ToolLinks({ country, className = "" }: { country: string | null | undefined; className?: string }) {
  if (!showsToolLinks(country)) return null;
  return (
    <nav data-tool-links aria-label={TOOL_LINKS_HEADING} className={className}>
      <h2 className="font-heading font-bold text-xl md:text-2xl text-foreground">{TOOL_LINKS_HEADING}</h2>
      <ul className="mt-3 space-y-2">
        {JOB_TOOL_LINKS.map((link) => (
          <li key={link.path}>
            <Link to={link.path} className="text-[15px] font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
