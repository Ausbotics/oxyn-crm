import { IconBrandClaude, IconBrandGoogleGemini, IconBrandOpenai, IconBrandSlack } from "@tabler/icons-react";

const APPS = [
  { name: "Slack", Icon: IconBrandSlack, body: "A morning message in your team channel: who sent what, and what's due today." },
  { name: "Claude", Icon: IconBrandClaude, body: "Ask about your leads and follow-ups, or log an email, from a chat." },
  { name: "ChatGPT", Icon: IconBrandOpenai, body: "The same tools, from any ChatGPT setup that can add an MCP server." },
  { name: "Gemini", Icon: IconBrandGoogleGemini, body: "Works with Gemini tools that connect to MCP servers, like Gemini CLI." },
];

export function IntegrationsSection() {
  return (
    <section id="integrations" className="ld-section ld-int" aria-labelledby="int-title">
      <div className="ld-wrap">
        <h2 id="int-title" className="ld-h2">
          Works with the tools you already use.
        </h2>
        <p className="ld-lead ld-int-lead">
          Post the day&apos;s numbers to Slack, and connect your AI assistant through MCP, using a personal access token you control.
        </p>
        <ul className="ld-int-grid">
          {APPS.map(({ name, Icon, body }) => (
            <li key={name} className="ld-int-card">
              <span className="ld-int-icon" aria-hidden="true">
                <Icon size={26} stroke={1.6} />
              </span>
              <h3 className="ld-h3">{name}</h3>
              <p className="ld-body">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
