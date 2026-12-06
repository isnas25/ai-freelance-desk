# AI Freelance Desk

A local AI projects and services platform. The Node.js app runs an embedded PostgreSQL database through PGlite. The database definitions are in schema.sql.

## Run in VS Code

1. Open the extracted source folder in VS Code.
2. Open Terminal and run npm ci. This installs the pinned PGlite dependency.
3. Run npm start, or choose Terminal → Run Task → Start AI Freelance Desk.
4. Open the printed local address, normally http://127.0.0.1:8787.

The first run creates project.pgdata and loads fictional sample records. Keep the terminal open. The project.pgdata folder contains local data and is excluded from Git. Previous SQLite versions have separate data files. Use a fresh project.pgdata folder to load the revised sample dataset. This release uses a fresh PostgreSQL sample database.

For a fresh rehearsal in PowerShell, run:

    $env:DEMO_DB = ':memory:'
    npm start

If the default port is in use, run:

    $env:PORT = '8791'
    npm start

## Studio tools

The 3D wireframe is drawn locally with Canvas and respects reduced-motion settings. Dashboard counts and confirmed payment totals come from PostgreSQL. The quote calculator transfers an estimate to the client project form. The proposal draft tool formats your own approach and timeline and transfers it to the freelancer proposal form. Both forms still require the user to review and submit them.

## Application and database

- Client and freelancer tools cover profiles, projects, proposals, assignments, payments and reviews.
- Administration tools maintain the skill and service catalogue.
- Manager reports show project status, freelancer activity, client and service activity, payment balances and confirmed payments by date. The admin workspace also registers and resolves support cases.
- The database has 14 tables, four views, two triggers, two SQL scalar functions and two native SQL stored procedures.
- accept_proposal validates the client and the open project, then inserts the assignment.
- payment_report returns payment rows and their total through an INOUT JSON result.
- The acceptance workflow uses a PostgreSQL transaction. The project row lock and the assignment primary key protect the one-assignment rule.

This local prototype uses fictional data, user profile selectors and append-only payment records. It does not process real payments. DEMO.md contains the six-member recording plan.



## Public GitHub Pages preview

GitHub Pages loads the fictional data in preview-data.json. It supports browsing projects, quote calculation, proposal drafting, and sample reports. Use the local PostgreSQL app to save records and run the database procedures.
