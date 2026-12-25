<div align="center">
  <img src="https://img.icons8.com/external-solid-bomsymbols-/91/FFFFFF/external-box-solid-business-and-finance-solid-bomsymbols--2.png" width="80" alt="PromptVault Logo" />
  <h1>PromptVault</h1>
  <p><strong>A local prompt release desk: draft, test, gate, then promote.</strong></p>

  [![React](https://img.shields.io/badge/React-18.x-blue?style=flat-square&logo=react)](https://reactjs.org/)
  [![Express](https://img.shields.io/badge/Express-4.x-black?style=flat-square&logo=express)](https://expressjs.com/)
  [![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=flat-square&logo=sqlite)](https://sqlite.org/)
  [![Gemini](https://img.shields.io/badge/Model-Gemini_2.5-orange?style=flat-square&logo=google)](https://deepmind.google/technologies/gemini/)
  [![Llama](https://img.shields.io/badge/Model-LLaMA_3.3-blueviolet?style=flat-square&logo=meta)](https://llama.meta.com/)
</div>

<br />

PromptVault is a local workspace for prompt releases. You save drafts, run a golden-case suite against the current production version, and promote only after the draft passes. The public endpoint always serves the promoted version.

## Features

- **Drafts stay drafts.** Saving a version no longer changes production.
- **Release gate.** A draft can be promoted only after it passes the case suite. If a rubric is set, every case must meet the minimum score, and the candidate average cannot fall below production.
- **Golden cases.** Store named variable sets and run the candidate and the current production version on the same inputs.
- **Explained scores.** The judge returns a 0-100 score, a short rationale, and a score for each rubric line.
- **Rollback.** Move production back to an earlier version that previously passed the suite.
- **Prompt contract.** Promotion pins the model and the required `{{variables}}` that callers must send.
- **Production call log.** Each public execute call records the version, model, latency, and result.
- **Version diff.** Compare the open draft with the current production text.
- **A/B compare.** Run two versions or models side by side, with scores when a rubric is set.
- **Bring your own keys.** Gemini and Groq keys are encrypted at rest in local SQLite. The workspace key can be rotated from Settings.

## Quick Start

Ensure you have Node.js and npm installed.

```bash
git clone https://github.com/jayjoshi20/promptvault.git
cd promptvault

# 1. Start the Backend API (Port 5001)
cd server
cp .env.example .env
npm install
npm run dev

# 2. Start the Frontend UI (Port 3000)
cd ../client
npm install
npm start
```

## Using Your Own Models

After the app is running, open **Settings** and add a Google Gemini key, a Groq key, or both. Keys are encrypted before they are written to SQLite. Suite grading uses Gemini.

## Release flow

1. Save a draft.
2. Add at least one golden case.
3. Run the suite on the model you intend to ship.
4. Promote the draft. The public endpoint then serves that version, model, and variable contract.

```bash
curl -X POST http://localhost:5001/api/public/execute/<PROMPT_ID> \
  -H "Authorization: Bearer <YOUR_WORKSPACE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"variables": {}}'
```

## Tech Stack

- **Frontend:** React, Tailwind CSS, Framer Motion, Lucide Icons, Axios.
- **Backend:** Node.js, Express, TypeScript, SQLite.
- **AI Integration:** `@google/generative-ai`, `groq-sdk`.
