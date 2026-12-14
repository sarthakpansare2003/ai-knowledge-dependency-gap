# The AI Knowledge Dependency Gap

Do AI tools really *know* small-town businesses, or do they only look smart
because they quietly search the internet?

This project tests that question and presents the results in a web dashboard.

## Key findings
- 60 queries x search OFF / ON = **120 responses, each verified by hand**
- Search OFF: **82.5%** wrong or made-up answers
- Search ON: **5.0%**
- Dependency Index: **77.5**
- Small town (Narayangaon) 86.7% vs city area (Kothrud) 78.3% wrong with search off
- With search on, the AI refused to answer 33.3% of Narayangaon questions vs 3.3% for Kothrud

Model tested: Gemini 3.1 Flash-Lite.

## What is in this repo
- A study of AI answers to questions about local businesses (dentists, tailors, restaurants), in English and Marathi
- A website with a results dashboard, a checklist for business owners,
  English/Marathi and dark mode, and the paper and report to download

## Screenshots
![Dashboard](screenshots/dashboard.png)
![Home](screenshots/home.png)

## Tech stack
Node.js, Express, SQLite (better-sqlite3), HTML, CSS, JavaScript,
bcrypt, helmet, express-session, Python (results scripts)

## Run it locally
```bash
npm install
cp .env.example .env      # then set SESSION_SECRET
npm start
```
Open http://localhost:3000

## Author
Sarthak Pansare, M.Sc. (IMCA), Dr. D. Y. Patil ACS College, Pimpri, Pune
[LinkedIn](https://linkedin.com/in/sarthak-pansare-020421393)