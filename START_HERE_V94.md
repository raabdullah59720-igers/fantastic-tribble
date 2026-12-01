# TERRAVEX v94 — Start Here

## Release
**v94 — AI Engineering Copilot & Autonomous Workflow** adds a dedicated project-aware command console to the existing AI Engineering Workbench.

## Important transparency note
This release uses a deterministic, local command interpreter and workflow orchestrator. It does **not** connect to ChatGPT, an external LLM, an AI API, or a cloud inference service. It can recognize a bounded set of English and Bangla commands and delegate work to installed v90–v93 engineering modules. Do not present this as open-ended generative AI.

## Prerequisites
The repository must already have the TerraVex upgrade chain installed through v93:
- v90 Solid Modeling Engine
- v91 BIM Clash Detection
- v91.1 Independent 3D Monitors
- v92 Structural Analysis & Calculation Solver
- v93 BOQ, BBS & Construction Documentation

## What v94 adds
- An independent Copilot panel mounted inside `page-aecworkbench`.
- English and Bangla deterministic command routing.
- Project readiness inspection across source files, parsed CAD geometry, 3D solid objects, v92 structural model, v91 clash data and v93 construction records.
- Safe calls to the installed v92 structural solver and v91 clash engine, subject to explicit prerequisite checks.
- v93 BOQ/BBS/document synchronization.
- A full workflow: inspect → structural solver → clash screening → construction synchronization → monitor refresh → output generation.
- A visible step ledger. Missing prerequisites are marked SKIPPED/BLOCKED rather than reported as successful.
- Separate HTML report, JSON project pack, BOQ CSV and BBS CSV downloads.

## Available commands
- `help` / `কমান্ড`
- `inspect project` / `প্রজেক্ট পরীক্ষা`
- `run structural analysis` / `স্ট্রাকচারাল বিশ্লেষণ চালাও`
- `run clash detection` / `ক্ল্যাশ পরীক্ষা করো`
- `sync BOQ` / `BOQ আপডেট করো`
- `generate final report` / `রিপোর্ট তৈরি করো`
- `refresh monitors` / `মনিটর আপডেট করো`
- `run full workflow` / `সম্পূর্ণ workflow চালাও`

The parser is intentionally conservative. Unsupported or ambiguous commands receive a clarification/blocked response. It does not delete or modify engineering geometry and cannot certify construction.

## First acceptance workflow
1. Install v94 using `Install-TerraVex-v94.ps1`.
2. Open **Engineering Sector → AI Engineering Workbench** and scroll to **AI Engineering Copilot & Autonomous Workflow**.
3. Type `inspect project` and review source/model readiness.
4. Run `run structural analysis` only after confirming supports, section properties, material properties, loads and combinations in v92.
5. Run `run clash detection` only when at least two current v90 solids exist.
6. Run `sync BOQ` to refresh v93 records.
7. Run `generate final report` or `run full workflow`.
8. Save the HTML, JSON, BOQ CSV and BBS CSV files. They are four separate downloads; v94 does not create a ZIP archive.

## Engineering boundaries
- Structural calculation remains delegated to the installed v92 first-order linear-elastic 2D frame FEM solver.
- Clash screening remains delegated to the installed v91 bounded mesh/BIM screen.
- BOQ/BBS calculations and construction report content remain under v93's existing input rules.
- A skipped workflow step means a prerequisite was missing or the installed engine did not return a valid result.
- No AI inference backend, 3D FEM, code-compliance certification, reinforcement design, live market rates, construction approval, or project database is added.

## Data retention
Conversation messages, workflow steps and generated project summaries are held in browser memory for the current session. Download the generated files to preserve them. The Copilot does not write back to CAD source files or a server database.
