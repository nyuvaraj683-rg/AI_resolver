# AI Career Guidance and Job Recommendation System

A runnable full-stack college project starter:
- React + Vite frontend
- Node.js + Express backend
- MySQL database
- JWT authentication with bcrypt password hashing
- Skill-based career matching, job recommendations, skill-gap analysis
- Resume text analyzer and career FAQ chatbot
- Admin endpoints for managing job listings

## Requirements
- Node.js 18+
- MySQL 8+
- npm

## 1. Create the database
Open MySQL Workbench or the MySQL command line and run `database/schema.sql`.

## 2. Configure the backend
```bash
cd backend
cp .env.example .env
```
Edit `.env` with your MySQL username/password and a long random JWT secret.

Install and start:
```bash
npm install
npm run dev
```
Backend runs at `http://localhost:5000`.

## 3. Configure the frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal (usually `http://localhost:5173`).

## Demo admin
Register a normal account in the website. Then, in MySQL, promote that account:
```sql
UPDATE users SET role = 'admin' WHERE email = 'your-email@example.com';
```
Log out and log in again to refresh the JWT role.

## Notes
- The recommendation engine in this starter uses transparent skill matching and weighted rules. It is an AI-inspired decision-support prototype, not a trained machine-learning model.
- The chatbot uses a local FAQ/keyword response engine. For a true generative AI chatbot, connect a provider API from the backend only; never put secret API keys in React.
- Resume analysis accepts `.txt` files and pasted text in this starter. Do not upload sensitive personal documents to a public demo.
- Change the JWT secret and use HTTPS before deployment.
