# VNIT Academic Attendance Management System

An admin-curated attendance tracker built for VNIT students to maintain compliance with the institute's 75% minimum attendance mandate—without manual timetable entry.

## Phase 1 (`v0.1.0`) Features
- Institute email domain validation (`@students.vnit.ac.in`) with JWT (`httpOnly` cookie) + bcrypt auth
- Zero-setup registration mapped directly to `{Batch, Branch, Section, Practical Group}`
- Sub-second daily attendance logger (`Present`, `Absent`, `Cancelled`, `Excused / OD`)
- Extra / makeup session logging and deletion
- Exact integer-arithmetic 75% compliance engine showing **Raw %**, **Adjusted %**, compliance zone (`>=80%`, `75–79.9%`, `<75%`), permissible absences, and consecutive sessions needed to recover
- Academic calendar holiday banner support

## Tech Stack
- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Backend:** Node.js, Express
- **Database:** PostgreSQL (`pg`)
- **Auth:** `bcryptjs` + `jsonwebtoken` (`httpOnly` cookies)

## Project Structure
```text
db/         PostgreSQL schema and sample seed data
server/     Express API, database pool, and 75% compliance engine
public/     Login/register UI, dashboard UI, styles, and client JS