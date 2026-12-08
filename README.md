# Job Application Tracker

## About the project

This app will help students and job seekers keep their applications in one
place. Users will be able to track where they applied, what stage each
application is in, and any interviews or follow-ups coming up.

My professor approved this idea. I started on December 1, 2026. Right now, the
page loads saved applications from SQLite through the Express server.
You can add applications, edit their details, update their status, and delete
ones you no longer want to track. You can search, filter, sort, and see upcoming
dates too. Testing and the final walkthrough are next.

## What the app will do

- Add an application with a company name, job title, and status.
- Save extra details like the location, job link, salary range, date applied,
  deadline, interview date, follow-up date, and notes.
- View, edit, and delete applications.
- Search by company or job title, filter by status, and sort by date.
- Show upcoming interviews, deadlines, and follow-ups.

The statuses will be interested, applied, interviewing, offered, rejected, and
withdrawn. Users will enter the information themselves. AI imports, LinkedIn
or Indeed syncing, automatic emails, and accounts can wait until a later version.

## Tools

- Vite, plain JavaScript, HTML, and CSS for the front end.
- Express for the API.
- SQLite for saving applications.

I chose plain JavaScript because I am more comfortable with it. Only the server
will access the database. Installed packages, database files, and secrets will
stay out of Git.

## How saving an application works

1. The user fills out the form and clicks Save.
2. The browser sends the information to Express using `fetch()`.
3. The server checks the input and sends back a clear message if something is wrong.
4. Valid information gets saved in SQLite using SQL placeholders.
5. The server sends back the saved application, and the page shows it.

The API saves new applications and edits in SQLite. They stay saved after a
refresh or server restart. Deleting removes the record from SQLite too.

## How to run it

You need Node.js 24 or newer. After cloning the repo, open a terminal in the
project folder and run:

```sh
npm install
npm run seed
npm run server
```

Leave that terminal running. Open a second terminal in the same folder and run:

```sh
npm run dev
```

Open the Local link Vite prints, usually `http://127.0.0.1:5173/`. After seeding,
the page should show six sample applications. Both terminals need to stay open.
Select **View application details** on a card to see its dates, salary, notes,
and saved job link.

Use the **New application** form to add a record. Company and job title are
required. Status starts as Interested, and the other fields are under
**More details (optional)**. A successful save clears the form and reloads the
list. A failed save keeps the form so you can fix the problem or retry.

Select **Edit application** on a card to fill the form with that record.
Change the details or status and select **Save changes**. This updates the
existing record instead of adding another one. **Cancel edit** leaves the
saved record alone. If you have unsaved changes, the page asks before
discarding them.

Select **Delete application** on a card to remove it. The confirmation names
the job and company. Cancel keeps it; confirming permanently deletes it.
The page shows a message if the request fails so you can try again.

Use **Search applications** to find a company or job title. **Filter by status**
narrows the results further. You can sort by newest added, company A–Z, or
newest date applied. Applications without an applied date go last in that sort.
**Clear filters** brings back the default view. These controls only change
what is shown; they do not change saved records or your unfinished form.

**Upcoming dates** lists interviews, deadlines, and follow-ups from today onward,
with the soonest first. It uses your local calendar date and includes all
applications except rejected and withdrawn ones. Filtering the cards does not
hide upcoming dates. Reloading, saving, editing, or deleting updates both lists.
Search and filter choices stay selected while you use the page, including
after a save or reload. A full browser refresh starts with the default view.

Express runs on port **3007**. Vite forwards requests starting with `/api` to
`http://127.0.0.1:3007`. Restart Express after changing `server.js`.

If the list cannot load, check that Express is running and select
**Reload applications**. The **Server connection** section also has a separate
connection check.

To build and preview the front end:

```sh
npm run build
npm run preview
```

Keep Express running and open the link the preview command prints. The preview
also forwards API requests to Express. Putting the files on GitHub does not
start the app.

No environment variables are needed yet.

## Database setup

`schema.sql` creates the applications table. `database.js` opens the database
and applies that schema. The database file is `data/job-tracker.db`; it is
created automatically and is ignored by Git.

`npm run seed` adds six fictional applications, one for each status. Run it
after installing the packages on a fresh clone. If the table already has
records, it leaves them alone. Running it again will not reset edits or add
duplicates.

Starting Express also creates the table if it does not exist, but it does not
add the sample records. An empty table shows **No saved applications yet.**
Run `npm run seed` if you want the sample records, then reload the list.

To check the database setup:

```sh
npm test
```

The tests use separate databases and do not change the project's database.

## API so far

- `GET /api/health` checks that Express is responding.
- `GET /api/applications` reads the saved applications from SQLite, newest IDs
  first. An empty table returns an empty list. A database error returns status
  500 with a message the page can handle.
- `POST /api/applications` saves a new application and returns it with status
  201. Invalid input returns status 400 with an error message. Requests must
  use JSON. Dates must be real dates, and job links must use HTTP or HTTPS.
- `PATCH /api/applications/:id` updates a saved application and returns it with
  status 200. Fields left out of the request keep their saved values. Invalid
  input returns 400; a missing or invalid ID returns 404. Empty optional text
  fields can be cleared, and empty dates are saved as null.
- `DELETE /api/applications/:id` removes that application from SQLite and
  returns status 200 with a message. A missing or invalid ID returns 404.
  A database error returns 500 without exposing database details.

`app.js` holds the routes. `server.js` opens the database and starts Express.
The browser calls `/api/applications` with `fetch()`, and Vite forwards the
request to Express. The returned records become the cards on the page.

## Plan for December 1–10

| Date | Work |
| --- | --- |
| Dec. 1 | Write the project plan and set up Git |
| Dec. 2 | Set up Vite, Express, and the proxy |
| Dec. 3 | Add the SQLite schema and seed script |
| Dec. 4 | Load applications from the API and show them |
| Dec. 5 | Add the application form |
| Dec. 6 | Edit applications and change their status |
| Dec. 7 | Delete applications with confirmation |
| Dec. 8 | Add search, filters, and upcoming dates |
| Dec. 9 | Test input checks, saved data, and page feedback |
| Dec. 10 | Check setup instructions, finish the README, and prepare the video |

This is the plan. Commits will show the work that actually gets done each day.

## Done so far

- **Dec. 1:** Added the project plan and `.gitignore`.
- **Dec. 2:** Added Vite, Express, and a page that checks the API connection.
  It shows when it is loading, connected, or unable to connect.
- **Dec. 3:** Added the SQLite table, database setup, and six sample applications.
  Tested repeat seeding, saved records, and database input checks.
- **Dec. 4:** Added the API route and application cards with expandable details.
  The list has loading, empty, error, and reload states.
- **Dec. 5 (Day 5):** Added the application form and POST route, including
  server validation, saving feedback, and form recovery after errors.
- **Dec. 5 (Day 6 work, finished early):** Added editing, status updates, canceling,
  and checks that edits stay saved after reopening the database.
- **Dec. 6 (Day 7 work, finished early):** Added deleting with confirmation,
  messages for success or errors, and checks for canceled and failed requests.
- **Dec. 7 (Day 8 work, finished early):** Added search, status filtering,
  sorting, and upcoming interviews, deadlines, and follow-ups.

## AI disclosure

I used ChatGPT/Codex to help with the plan, `.gitignore`, Vite and Express
setup, page code, CSS, README wording, and testing.

On Day 3, it helped write the SQLite schema, database helper, seed script, and
database tests. Inserts use SQL placeholders, and the seed skips tables that
already have records.

On Day 4, it helped add the application-list API, cards, details, styles, and API
tests. Saved text is displayed as text, and job links only open HTTP or HTTPS
addresses.

The Day 4 API tests checked empty lists, saved records, changed records, and
database errors. DOM checks covered the cards, details, loading and error
messages, empty lists, retrying, and displaying text without running it as HTML.

The plan was checked against the assignment requirements. The API was tested
both directly and through Vite. Automated DOM tests checked loading, successful
connections, failed responses, and retrying. The build passed. The automated
browser could not launch at that stage; a later browser check is described below.

One change to the first AI-generated server code was the startup message. It
could say the server was running even when the port was already in use. The
code was changed to check for that error before showing a success message.

This section will be updated as more work gets done.

On Day 5, AI helped add the form, validation, POST route, and tests. The server
checks required fields, lengths, statuses, dates, and links even if someone
skips the browser's form checks.

For Day 6, completed on December 5, AI helped reuse the form for edits and add
the PATCH route and tests. A review caught a focus problem: the page tried to
focus an Edit button while it was still disabled. The code now enables it
before restoring keyboard focus.

All 18 API and database tests passed after these changes, along with the build.
Form checks covered adding, editing, canceling, retrying failed saves, and
clearing optional fields. A separate database test checked that a new application
and its edits were still there after reopening the database. The live browser
also showed the six sample records, filled the edit form, and canceled the edit.

The Day 3 tests passed for required fields and statuses, repeat seeding, keeping
edits, reading saved records from another process, and rolling back a failed
seed. The generated database stays out of Git.

For Day 7, completed on December 6, AI helped add the delete button,
confirmation, DELETE route, and tests. The button waits for the server before
showing success. Deleting an application clears its edit form, while deleting
a different application keeps the form's unsaved changes.

All 23 API and database tests passed, along with the build. The deletion tests
checked the selected record, invalid IDs, database errors, and reopening the
database. Form checks covered canceling, failed requests, retrying, and keeping
unsaved edits. The live browser confirmation was canceled and kept all records.

For Day 8, completed on December 7, AI helped add the search, filter and sort
controls, upcoming dates, and tests. The page uses the records it loaded from
the API to choose what to show. Filtering and sorting leave the saved data alone.
Date checks use the user's local day so dates do not shift around midnight UTC.

All 36 tests and the build passed. The new tests cover combined filters,
sorting, missing dates, upcoming dates, and timezone boundaries. Form checks
covered drafts, filtered saves and deletes, loading errors, retrying, and old
responses arriving late. The live browser also checked search, no matches,
company sorting, and clearing filters without changing saved records.

## Video

The 5–8 minute demo and reflection video will be added after the app is working.
