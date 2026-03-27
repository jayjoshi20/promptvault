<div align="center">
  <img src="https://img.icons8.com/external-solid-bomsymbols-/91/FFFFFF/external-box-solid-business-and-finance-solid-bomsymbols--2.png" width="80" alt="PromptVault Logo" />
  <h1>PromptVault</h1>
  <p><strong>A Premium AI Engineering Workspace for LLM Prompt Management & Evaluation</strong></p>
  
  [![React](https://img.shields.io/badge/React-18.x-blue?style=flat-square&logo=react)](https://reactjs.org/)
  [![Express](https://img.shields.io/badge/Express-4.x-black?style=flat-square&logo=express)](https://expressjs.com/)
  [![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=flat-square&logo=sqlite)](https://sqlite.org/)
  [![Gemini](https://img.shields.io/badge/Model-Gemini_2.5-orange?style=flat-square&logo=google)](https://deepmind.google/technologies/gemini/)
  [![Llama](https://img.shields.io/badge/Model-LLaMA_3.3-blueviolet?style=flat-square&logo=meta)](https://llama.meta.com/)
  <br/><br/>
  <a href="https://render.com/deploy"><img src="https://render.com/images/deploy-to-render-button.svg" alt="Deploy to Render"></a>
</div>

<br />

PromptVault is a highly-polished, enterprise-ready playground designed specifically for AI engineers. Built with a sleek, Linear-inspired interface using Framer Motion, it offers absolute control over prompt engineering workflows, allowing you to develop, test, version-control, and automatically evaluate prompts across multiple LLMs.

## ✨ Features

- **Linear-Inspired 360° Workspace UI:** Advanced glassmorphism, spatial glows, and fluid micro-interactions built entirely with Tailwind CSS and Framer Motion. 
- **Auto-Evaluation Grading Logic:** Define a strict rule-based Rubric for any prompt. A dedicated AI judge intercepts the test output and scores the generation (`0-100`) against your rubric in real-time.
- **Compare A/B Split-Testing:** Execute two different prompt versions—or two different models (e.g., LLaMA vs Gemini)—simultaneously on a split screen to visualize output and speed differences precisely.
- **Granular LLM Parameters:** Modify `Temperature`, `Top P`, and `Max Tokens` using a dedicated parameter overlay.
- **Secure Model Agnosticism:** Bring your own API Keys for Google Gemini or Groq (LLaMA). All keys are encrypted at rest locally in SQLite.
- **Deployment API System:** Generate a `workspace_api_key` and execute your locked-in production prompts directly from your external Python/JS applications via a public `POST` endpoint.

## 🚀 Quick Start

Ensure you have Node.js and npm installed.

```bash
# Clone the repository
git clone https://github.com/your-username/promptvault.git
cd promptvault

# 1. Start the Backend API (Port 5001)
cd server
npm install
npm run dev

# 2. Start the Frontend UI (Port 3000)
# In a separate terminal:
cd client
npm install
npm start
```

## 🔐 Using Your Own Models
Yes! **Any model will work out of the box.** 
Once the application is running, navigate to the **Settings** page via the sidebar to input your API keys for Google Gemini or Groq. The keys are saved locally in the SQLite database and injected at runtime, meaning anyone cloning this repository can safely plug in their native API keys without touching the `.env` code.

## 🛠️ Tech Stack

- **Frontend:** React 18, Tailwind CSS, Framer Motion, Lucide Icons, Axios.
- **Backend:** Node.js, Express, TypeScript, SQLite3 (No external DB setup required).
- **AI Integration:** `@google/generative-ai`, `groq-sdk`.

## 💼 Built For Planners
PromptVault tracks detailed analytics on execution speeds (latency), token usage, and history commits. The `sqlite` file provisions itself autonomously on first-boot, ensuring this monorepo is completely portable for immediate local deployment.

---

<div align="center">
  <sub>Built as a showcase of modern AI UI engineering and full-stack development.</sub>
</div>
