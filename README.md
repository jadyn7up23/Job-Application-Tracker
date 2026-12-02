# Job Application Tracker

## About the project

This web app will help students and other job seekers keep track of their job
applications. It will keep company details, application stages, and important
dates in one place so users can see what needs their attention.

The professor has approved the project goal. Development began on December 1,
2026. This repository currently contains the plan only; the app is not built yet.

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

## Planned technology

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

There is no runnable application yet. The next development step will add the
package files and start commands. Database creation, seeding, and any required
environment configuration will be documented as they are implemented.

## AI disclosure statement

ChatGPT/Codex helped turn the approved proposal and assignment requirements into
this initial plan and created the Git ignore file. No application code has been
generated yet.

The Day 1 plan was checked against the supplied assignment: it calls for a Vite
front end, an Express API with create/read/update/delete operations, SQLite
persistence, server validation, schema and seed files, setup instructions, and
a video tracing one action through the stack.

As development continues, this section will record the actual AI assistance,
tests, and changes made to AI output. The final disclosure must include a real
example of an adjustment made during development.

## Video

The 5–8 minute demonstration and reflection video will be recorded after the app
works. Its submission link will be added here.
