# Portfolio Projects

A collection of personal projects that showcase my progression from foundational programming concepts to more applied, real-world problem solving. These projects go beyond guided coursework and reflect my growing ability to design, structure, and build independently.

---

## Projects

### 🧺 The Laundry Butler Website (2026) — [Live Site](https://thelaundrybutlerinc.com)

The public website of The Laundry Butler, the laundry shop I co-own in Cebu City. Customers can see prices, turnaround times, and answers to common questions, then call, message, or get directions in one tap.

I led the design, wording, testing, and launch, including the domain, hosting, and Google Search Console setup. The code was written with AI assistance.

**Key Features:**

* Mobile-first layout where each section fits one phone screen
* About section built as a washing machine that spins at the press of a button, and shows the shop's other logo when it stops
* Illustrated map of the block, with things to do while the laundry is being done
* Reasons to choose the shop on napkins that unfold when tapped, using only HTML and CSS
* Prices kept in one file, so a change updates the whole site
* Structured data, a sitemap, and a share image for search engines and social media
* Google Lighthouse scores of 100 on laptop, and 98 to 100 on phone (December 2026)

**Stack:** Next.js · React · TypeScript · CSS Modules · Cloudflare Workers

---

### 🧾 Laundry POS (2026, in progress)

A point-of-sale and back-office system designed around how our laundry shop really runs, from the counter to payroll. It has a demo mode with made-up data, which can also run as a cafe or a restaurant.

I set the requirements and business rules, and test each part. The code is written with AI assistance.

**Key Features:**

* Register, customers, transactions, and cash drawer
* Inventory, expenses, and sales reports
* Staff schedules, time records, and payroll
* Multiple branches, with access by role
* Data is saved in files for now, with a database planned for a later phase

See the [screenshots, decisions, and code samples](Laundry%20POS/README.md). The full code is private because the system is built for a real business.

**Stack:** Next.js · React · TypeScript · Server Actions · Recharts

---

### 🎓 EdspertCoding (2026)

A coding practice app that starts from zero. Each lesson explains one idea, lets you write it yourself, and asks you to explain it in your own words. Later lessons build up to real code from my own projects. I made it to understand those projects well enough to write and explain them without help.

I set how it teaches and what gets built, and review each part. The code and lessons are written with AI assistance.

**Key Features:**

* 149 lessons, from HTML and CSS to React, SQL, Python, and Git, with practice lessons that repeat earlier topics from memory
* Code that runs and is checked inside the lesson, with a real terminal for Git
* Skill levels based only on finished lessons, with a record of every try
* Profiles, so several people can learn on one PC
* A second version without my project code, installed on a friend's laptop
* Layouts for phone, tablet, laptop, and full HD screens

See the [screenshots, decisions, and code samples](EdspertCoding/README.md). The full code is private because many lessons quote the Laundry POS.

**Stack:** Next.js · React · TypeScript · CSS Modules · Monaco Editor · Pyodide

---

### 📊 COVID-19 Pandemic Steam Gaming Analysis (2021)

Exploratory data analysis on Steam gaming trends during the COVID-19 pandemic, focusing on player behavior shifts and engagement patterns during global lockdowns.

**Stack:** Python · Pandas · NumPy · SciPy · Matplotlib · Jupyter Notebook

---

### 🐉 Creature Summoner (2026)

A JavaScript console-based summoning simulator that generates a random mythical creature with attributes such as color, element, rarity, and power level. The experience is enhanced with asynchronous delays to simulate a dramatic summoning sequence.

This project demonstrates core JavaScript fundamentals while introducing asynchronous programming concepts like `async/await` and Promises in a practical, interactive way.

**Key Features:**

* Randomized creature generation (creature, color, element, rarity)
* Dynamic power scaling based on rarity
* Timed summoning sequence using async/await
* Conditional messaging based on rarity outcome

**Stack:** JavaScript · Node.js (Console)

---

### 🌐 Portfolio Website (2026)

A responsive personal portfolio website showcasing my projects, technical skills, and professional background. Built with a focus on clean UI, interactivity, and real-world functionality.

**Key Features:**
* Animated sections
* Interactive project cards
* Skill icons carousel 
* Fully functional contact form powered by EmailJS

**Stack:** HTML · CSS · JavaScript · EmailJS

---

### 🤖 Reddit Client (2026) — [Live Demo](https://emdrargon-redditclient.netlify.app/)

A Reddit-style browsing client built as a capstone project to master complex state management and client-side routing. Powered by a local mock data engine to bypass cloud provider IP restrictions on Reddit's unauthenticated endpoints, the app allows users to browse popular subreddits, view dynamic post feeds, query content via a global search bar, and dive into full comment threads. Configured as an installable Progressive Web App (PWA) for mobile and desktop.

This project demonstrates advanced React patterns, structured state coordination across multiple slices, and practical architectural problem-solving when navigating third-party API limitations.

**Key Features:**
* Installable PWA with custom app icons and standalone display mode
* Fully managed global state via Redux Toolkit (Slices, Async Thunks, and lifecycle handling)
* Multi-slice interaction (e.g., cross-slice state resets when switching communities)
* Recursive nested comment rendering to parse infinitely deep reply trees
* Client-side routing with parameter-driven data fetching (`/post/:postId`)
* Resilient data architecture utilizing a mock-data failover while preserving full, production-ready live fetch thunks in the codebase

**Stack:** React · TypeScript · Redux Toolkit · React Router v6 · Vite & Vite PWA Plugin · Netlify (deployment + serverless function)

---

## 📈 Notes

* This portfolio reflects my transition into full-stack development.
* Projects are intentionally iterative—focusing on clarity, structure, and continuous improvement rather than complexity alone.
* Next: a database and backend API for the POS, then customer sign-in and pick-up orders on the laundry website.

---
