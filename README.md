# VNIT Academic Attendance Management System

An admin-curated attendance tracker built for VNIT students to maintain compliance with the institute's 75% minimum attendance mandate—without manual timetable entry.

## Phase 1 (`v0.1.0`) Features
- **Authentication & Security:**
  - Institute email domain validation (`@students.vnit.ac.in`)
  - Google OAuth 2.0 Sign-In (Google Identity Services)
  - JWT (`httpOnly` cookie) session management + `bcryptjs` password hashing
- **Zero-Setup Onboarding:** Direct mapping to `{Batch, Branch, Section, Practical Group}`
- **Daily Attendance Logger:** Sub-second tracking for `Present`, `Absent`, `Cancelled`, and `Excused / OD`
- **Extra / Makeup Sessions:** Log and delete extra classes outside the regular timetable
- **75% Compliance Engine:** Exact integer-arithmetic calculations showing:
  - **Raw %** and **Adjusted %**
  - Compliance zones (`>=80%` Safe, `75–79.9%` Warning, `<75%` Critical)
  - Permissible absences remaining and consecutive sessions needed to recover
- **Academic Calendar Integration:** Automatic holiday banner support
- **Modern UI & Theming:** Responsive Indigo-Slate design with persistent Light/Dark mode support via a floating action button (FAB) and `localStorage`

## Tech Stack
- **Frontend:** HTML5, CSS3 (custom properties/variables), Vanilla JavaScript
- **Backend:** Node.js, Express
- **Database:** PostgreSQL (`pg`)
- **Auth:** Google Identity Services (OAuth 2.0), `bcryptjs`, `jsonwebtoken` (`httpOnly` cookies)

## Project Structure
```text
db/         PostgreSQL schema and sample seed data
server/     Express API, database pool, and 75% compliance engine
public/     Login/register UI, dashboard UI, styles (style.css), and client JS (auth.js, theme.js)
