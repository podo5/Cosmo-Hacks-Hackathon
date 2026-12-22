# Sorum 🎓

### A Forum for Students.

**One School. One Community.**

Sorum is a student-focused school community platform designed to bring the entire campus experience together in one digital space.

Schools are more than classrooms. They are communities built around friendships, clubs, competitions, events, ideas and shared experiences. Sorum aims to connect these activities through a centralised digital ecosystem where students can connect, collaborate, organise and contribute.

Rather than functioning as just another social networking application or school management system, Sorum combines the social experience of a student community with practical tools for organising and managing campus activities.

## ✨ Key Features

### 1. CampusFeed

- Create and share posts.
- Like, comment on and save posts.
- Discover announcements and updates.
- Engage with school activities and discussions.
- Report content and access official announcements.

### 2. Campus Communities

- Discover school clubs, societies, teams and committees.
- Explore organisation profiles and activities.
- Apply for membership.
- Manage membership requests and approvals.
- Participate in club discussions.

### 3. EventHub

- Browse and search upcoming events.
- Register for activities.
- Manage event applications and approvals.
- Track event participation.
- Access QR-based check-in and calendar downloads.

### 4. TeamFinder

- Discover recruitment opportunities.
- Explore required skills and roles.
- Apply to join teams.
- Review and manage applications.

### 5. Student Profiles

- Showcase skills and interests.
- Display organisation memberships.
- Highlight achievements and participation.
- Connect with other students.

### 6. CouncilConnect

- Manage student council responsibilities and tasks.
- Coordinate activities and departments.
- Review suggestions.
- Publish announcements.
- Support communication between student leadership and school administration.

### 7. Knowledge Exchange

A collaborative resource-sharing space for students to:

- Share study notes and revision resources.
- Exchange previously completed and released answer sheets.
- Discover subject-specific learning materials.
- Access resources shared by students from different grades.

### 8. Additional Platform Features

- Direct messaging with attachments and voice notes.
- Personal calendar.
- Notifications and activity updates.
- Global search and saved posts.
- VolunteerHub for volunteering opportunities.
- Settings with accessibility and privacy options.
- In-app help assistant.

**Roadmap:** SmartCanteen, FeedbackHub and additional Campus Services.

## 🏫 A Student-Governed Ecosystem

Sorum is designed around the idea that students should play an active role in shaping their school communities.

The platform supports a structured governance model:

- **Principal:** Overall supervision and final authority.
- **School Administration:** Platform configuration, user management and moderation.
- **Teacher Coordinators:** Oversight of assigned activities and organisations.
- **Student Council:** Coordination of student initiatives and responsibilities.
- **Organisation Leaders:** Management of their respective clubs, teams and societies.
- **Students:** Participation, collaboration and contribution.

Role-based access ensures that different users have permissions appropriate to their responsibilities.

## 🚀 Getting Started

### Prerequisites

- Node.js 18.18 or later
- npm
- Git

### Installation

1. Clone the repository:

```bash
git clone https://github.com/podo5/Cosmo-Hacks-Hackathon.git
```

2. Navigate into the project directory:

```bash
cd Cosmo-Hacks-Hackathon
```

3. Install dependencies:

```bash
npm install
```

4. Start the development server:

```bash
npm run dev
```

5. Open your browser and visit:

```text
http://localhost:3000
```

### Other Commands

```bash
npm test
npm run build
npm run format:check
```

The application uses a local JSON-based demo data layer. The `.data/db.json` file is generated automatically from seed data on the first request. Delete it to reset the demo data.

## 👥 Exploring the Demo

The demo uses persona selection instead of passwords. Choose a persona on `/login` and switch between personas using the header dropdown.

Suggested demonstration:

1. Sign in as **Ben Okafor** (student) and request to join the Robotics Club.
2. Switch to **Maya Fernandes** (club president) and approve Ben's membership.
3. As Ben, register for the CodeForCampus Hackathon.
4. As Maya, review event applications and publish an event update.
5. Switch back to Ben to explore the feed, notifications and profile.
6. Sign in as **Sarah Whitman** (council president) to review suggestions and publish an announcement.
7. Switch to the Principal persona to explore administrative approvals and reports.

## 🛠️ Technology and Architecture

- **Next.js 15 (App Router)** – Application framework.
- **React 19** – User interface.
- **TypeScript** – Application logic and type safety.
- **Tailwind CSS v4** – Styling and design system.
- **Server Actions** – Application mutations.
- **Local JSON data layer** – Demo storage and seeded data.
- **Vitest** – Testing.

The application uses server-side permission checks for role-based access, membership management, event capacity, messaging privacy and content moderation.

The local data layer mirrors a structured database schema and can be adapted for a production database such as PostgreSQL with Supabase.

## 🔐 Security and Privacy

Sorum includes server-side validation and permission checks for important application operations.

- Uploads are validated against MIME-type allowlists and size limits.
- Direct-message attachments are served through participant-restricted routes.
- Role permissions are scoped to their respective organisations and events.
- Content moderation, blocking and privacy rules are handled server-side.

**Demo limitation:** Authentication currently uses persona selection rather than password-based accounts, and application data is stored locally in a JSON file. This is a hackathon prototype, not a production-ready school deployment.

## 🌱 Future Scope

Possible future developments include:

- SmartCanteen for cafeteria menus and pre-orders.
- FeedbackHub for student suggestions and proposals.
- AI-assisted team matching and recommendations.
- Analytics for understanding student participation.
- Expanded school administration and multi-school support.
- Integration with real authentication and cloud database services.

These represent potential future developments rather than claims about currently implemented functionality.

## 🎯 Our Vision

We envision a school environment where participation is easier, opportunities are more accessible and students have a greater sense of involvement in their communities.

Sorum aims to make school life more connected by bringing together the people, organisations, activities and resources that make a campus what it is.

**Because a school is not just a place to study. It is a community to be part of.**

---

**Project:** Sorum  
**Tagline:** A Forum for Students.  
**Category:** Education Technology / Student Community Platform  
**Purpose:** Improving student engagement, collaboration and participation in school life.

_Built with the belief that every student should have a place to connect, contribute and belong._
