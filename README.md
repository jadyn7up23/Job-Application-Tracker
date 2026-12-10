# Job Application Tracker

## About the project

This app helps students and job seekers keep their job applications in one place.
Users can save job details, update an application's status, and keep track of
interviews, deadlines, and follow-ups.

## Setup instructions

You need Node.js 24 or newer and Git. No environment variables or API keys are required.

From a fresh clone, run:

```sh
git clone https://github.com/jadyn7up23/Job-Application-Tracker.git
cd Job-Application-Tracker
npm ci
npm run seed
npm run server
```

The seed command creates the database and adds six sample applications when
the database is empty. Existing applications are kept.

Leave that terminal running. Open a second terminal in the same project folder
and run:

```sh
npm run dev
```

Open the Local address Vite prints, usually http://127.0.0.1:5173/.
Keep both terminals running. Express uses port 3007.

Applications are saved in `data/job-tracker.db` and remain after a page reload
or server restart.

## AI disclosure

I asked ai to help me build a day by day plan, I also asked it to help connect the database. It did the css, and help test for errors
