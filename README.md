# Job Application Tracker

## About the project

This web app will help students and other job seekers keep track of their job
applications. It will keep company details, application stages, and important
dates in one place so users can see what needs their attention.

The professor has approved the project goal. Development began on December 1,
2026. The Vite front end and Express server are now set up. The page checks its
connection to the API; application records and SQLite storage will come next.

## First-version scope

Users will be able to:

- Add an application with a company name, job title, and current status.
- Save a location, job-posting link, salary range, application date, deadline,
  interview date, follow-up date, and notes when those details are available.
- View saved applications and open their details.
- Edit an application or move it to a different stage.
- Delete an application after confirming.
- Search by company or job title, filter by status, and sort by date.
- See upcoming interviews, deadlines, and follow-ups.

Application stages will be interested, applied, interviewing, offered, rejected,
and withdrawn. The first version will use manually entered records and
status-filtered views. AI imports, direct LinkedIn or Indeed syncing, automated
emails, and user accounts are outside this version's scope.

## Technology

- **Front end:** Vite with plain JavaScript, HTML, and CSS.
- **Server:** Express with JSON API routes.
- **Storage:** SQLite, accessed only by the server.

Plain JavaScript follows the developer's stated preference from earlier class
work. A schema file and seed script will be added when database work begins.
The generated database, installed packages, and environment secrets will stay
out of Git.

## Main workflow

1. A user fills out the New Application form and selects Save.
2. The browser sends the entered data to an Express API route with `fetch()`.
3. Express validates the input and returns a clear error if required information
   is missing or invalid.
4. For valid input, the server uses SQL placeholders to insert the application
   into SQLite.
5. The API returns the saved record, and the browser displays it in the list.
6. Refreshing the page retrieves the records from the API. Restarting the server
   does not remove them because SQLite stores them on disk.

The API will also support retrieving, editing, and deleting applications.

## Development plan

| Date | Planned work |
| --- | --- |
| December 1 | Document the approved goal, scope, and main workflow |
| December 2 | Set up Vite, Express, and the development proxy |
| December 3 | Create the SQLite schema and seed script |
| December 4 | Retrieve applications through the API and display them |
| December 5 | Add applications through a labeled form |
| December 6 | Edit applications and update their status |
| December 7 | Delete applications with confirmation |
| December 8 | Add search, filters, and upcoming-date views |
| December 9 | Test validation, persistence, and loading/error feedback |
| December 10 | Verify fresh-clone setup, finish documentation, and prepare the video |

Each commit will record completed work when it happens. Dates above are a plan,
not a claim that the work is already finished.

## Setup instructions

Use Node.js 24 or newer. After cloning this repository, open a terminal in the
project folder and install the packages:

```sh
npm install
```

Start Express in that terminal:

```sh
npm run server
```

Leave it running. Open a second terminal in the same folder and start Vite:

```sh
npm run dev
```

Open the Local address printed by Vite, normally `http://127.0.0.1:5173/`.
The page should say **Connected to the job tracker server.** Keep both terminals
running. If the server is stopped, the page shows a connection error when it
checks again. Start Express and select **Check again** to retry.

Express uses port **3007**. Vite forwards `/api` requests to
`http://127.0.0.1:3007`, so the front end can use `fetch("/api/health")`.
Restart Express after editing `server.js`.

To check and preview the production front end:

```sh
npm run build
npm run preview
```

Open the address printed by the preview command and keep Express running in the
other terminal. The preview proxy also forwards API requests to port 3007.
Uploading the source files alone to GitHub does not run either server.

No environment variables are needed at this stage. Database creation and seed
instructions will be added with the database work.

## Development progress

- **December 1:** Wrote the approved project plan and configured Git ignores.
- **December 2:** Added Vite, Express, the API connection check, and the proxy.
  The page has loading, success, and error feedback with a retry button.

## AI disclosure statement

ChatGPT/Codex helped write the initial plan and Git ignore file. On Day 2, it
helped create the Vite and Express setup, the connection-check page, the CSS,
and these setup instructions. It also helped test the API and client feedback.

The Day 1 plan was checked against the supplied assignment: it calls for a Vite
front end, an Express API with create/read/update/delete operations, SQLite
persistence, server validation, schema and seed files, setup instructions, and
a video tracing one action through the stack.

The Day 2 setup was checked against the project plan, including keeping
database and application features for later steps. The front end uses plain
JavaScript, following the preference stated during earlier class work.

The API was tested directly and through Vite. An automated DOM check exercised
loading, connection success, failed responses, and retrying after an error.
The production build passed. A full automated browser launch was blocked by
the local environment, so a visual browser check remains.

One adjustment to the first AI-generated server draft was its startup callback.
It initially printed a success message without checking whether Express passed
an error. The callback now checks for a startup error and exits unsuccessfully
instead of reporting a working server when the port is already occupied.

This disclosure will be updated as the remaining features are developed.

## Video

The 5–8 minute demonstration and reflection video will be recorded after the app
works. Its submission link will be added here.
