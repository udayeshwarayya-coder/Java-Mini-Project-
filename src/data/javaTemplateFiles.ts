import type { ProjectFile } from '../types';

export const JAVA_TEMPLATE_FILES: ProjectFile[] = [
  {
    path: 'src/main/resources/templates/layout.html',
    layer: 'templates',
    language: 'html',
    summary: 'Shared Thymeleaf layout fragment with archival header navigation and auth-aware button.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
<head th:fragment="head(pageTitle)">
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title th:text="\${pageTitle} + ' | Department Activity Report Generator'">Department Activity Report Generator</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <link rel="stylesheet" th:href="@{/css/styles.css}" />
</head>
<body>
<header th:fragment="topbar" class="topbar no-print">
    <a th:href="@{/}" class="brand">Activity Report Studio</a>
    <nav class="nav-links">
        <a th:href="@{/}">Overview</a>
        <a th:href="@{/activities}">Activities</a>
        <a sec:authorize="hasRole('ADMIN')" th:href="@{/reports}">Reports</a>
        <a sec:authorize="hasRole('ADMIN')" th:href="@{/activities/new}">New Activity</a>
    </nav>
    <div class="nav-actions">
        <a sec:authorize="!isAuthenticated()" th:href="@{/login}" class="btn-primary">Admin Sign In</a>
        <form sec:authorize="isAuthenticated()" th:action="@{/logout}" method="post" class="inline-form">
            <button type="submit" class="btn-outline">Sign Out</button>
        </form>
    </div>
</header>

<footer th:fragment="footer" class="site-footer no-print">
    <span>Department Activity Report Generator</span>
    <span aria-hidden="true">·</span>
    <span>Java 17, Spring Boot 3, Thymeleaf &amp; Supabase</span>
</footer>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/index.html',
    layer: 'templates',
    language: 'html',
    summary: 'Editorial landing page with 3D CSS architectural card stack and summary statistics.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head('Overview')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container">
    <section class="hero-grid">
        <div>
            <p class="kicker" th:text="\${departmentName} + ' · ' + \${academicYear}">
                Department of Computer Science and Engineering · 2026-27
            </p>
            <h1 class="hero-title">Document Every Academic Event with Precision.</h1>
            <p class="hero-copy">
                Create, validate, archive, and print official Visvesvaraya Technological University
                activity reports. Photographs upload directly to Supabase Storage with a strict
                4 MB total size limit per submission.
            </p>
            <div class="cta-row">
                <a th:href="@{/activities}" class="btn-primary">Browse Activities</a>
                <a th:href="@{/activities/new}" class="btn-outline">Log New Activity</a>
            </div>
        </div>

        <div class="scene-3d-stage" aria-hidden="true">
            <div class="layer-stack-3d" data-tilt-stage>
                <div class="layer-plate layer-controller">
                    <span>01 · Controller Layer</span>
                    <small>ActivityController &amp; AuthController</small>
                </div>
                <div class="layer-plate layer-service">
                    <span>02 · Service Layer</span>
                    <small>ActivityService &amp; SupabaseStorageService</small>
                </div>
                <div class="layer-plate layer-repository">
                    <span>03 · Repository Layer</span>
                    <small>Spring Data JPA Parameterized Queries</small>
                </div>
                <div class="layer-plate layer-model">
                    <span>04 · Model &amp; Supabase</span>
                    <small>PostgreSQL Tables &amp; Cloud Photo Bucket</small>
                </div>
            </div>
        </div>
    </section>

    <section class="stats-strip">
        <div class="stat-cell">
            <span class="stat-label">Activities Logged</span>
            <strong class="stat-value tabular" th:text="\${totalActivities}">0</strong>
        </div>
        <div class="stat-cell">
            <span class="stat-label">Total Participants</span>
            <strong class="stat-value tabular" th:text="\${totalParticipants}">0</strong>
        </div>
        <div class="stat-cell">
            <span class="stat-label">Activity Types</span>
            <strong class="stat-value tabular">5</strong>
        </div>
        <div class="stat-cell">
            <span class="stat-label">Max Photo Upload</span>
            <strong class="stat-value tabular">4.0 MB</strong>
        </div>
    </section>

    <section class="recent-section" th:if="\${!#lists.isEmpty(recentActivities)}">
        <div class="section-heading">
            <h2>Recent Department Reports</h2>
            <a th:href="@{/activities}" class="text-link">View All Reports</a>
        </div>
        <div class="card-grid">
            <a th:each="act : \${recentActivities}"
               th:href="@{/activities/{id}(id=\${act.id})}"
               class="activity-card tilt-card">
                <p class="card-meta">
                    <span th:text="\${act.type.displayName}">Workshop</span>
                    <span aria-hidden="true">·</span>
                    <span th:text="\${act.activityDate}">2026-10-12</span>
                </p>
                <h3 th:text="\${act.title}">Activity Title</h3>
                <p class="card-sub" th:text="\${act.venue} + ' · ' + \${act.participantCount} + ' participants'">
                    Seminar Hall · 60 participants
                </p>
            </a>
        </div>
    </section>
</main>

<div th:replace="~{layout :: footer}"></div>
<script th:src="@{/js/effects3d.js}"></script>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/login.html',
    layer: 'templates',
    language: 'html',
    summary: 'Clean admin login form protected by Spring Security CSRF tokens.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head('Admin Sign In')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container auth-container">
    <section class="paper-panel tilt-card">
        <p class="kicker">Protected Management Access</p>
        <h1 class="panel-title">Admin Sign In</h1>
        <p class="muted">
            Sign in with the credentials configured in your environment variables
            (<code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code>).
        </p>

        <div th:if="\${param.error}" class="alert alert-error" role="alert">
            Invalid username or password. Please verify your credentials and try again.
        </div>

        <form th:action="@{/login}" method="post" class="form-stack">
            <div class="field">
                <label for="username">Username</label>
                <input id="username" name="username" type="text" required autocomplete="username" />
            </div>
            <div class="field">
                <label for="password">Password</label>
                <input id="password" name="password" type="password" required autocomplete="current-password" />
            </div>
            <button type="submit" class="btn-primary btn-full">Sign In</button>
        </form>
    </section>
</main>

<div th:replace="~{layout :: footer}"></div>
<script th:src="@{/js/effects3d.js}"></script>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/activities/list.html',
    layer: 'templates',
    language: 'html',
    summary: 'Searchable and type-filterable catalog of department activities with 3D tilt cards.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
<head th:replace="~{layout :: head('Activities')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container">
    <div class="section-heading">
        <div>
            <p class="kicker" th:text="\${departmentName}">Department of Computer Science and Engineering</p>
            <h1 class="page-title">Department Activities</h1>
        </div>
        <a sec:authorize="hasRole('ADMIN')" th:href="@{/activities/new}" class="btn-primary">Add Activity</a>
    </div>

    <div th:if="\${successMessage}" class="alert alert-success" role="status" th:text="\${successMessage}"></div>
    <div th:if="\${errorMessage}" class="alert alert-error" role="alert" th:text="\${errorMessage}"></div>

    <form th:action="@{/activities}" method="get" class="search-bar">
        <input type="text" name="q" th:value="\${query}"
               placeholder="Search by title, coordinator, resource person, or venue..." />
        <select name="type">
            <option value="">All Activity Types</option>
            <option th:each="t : \${activityTypes}"
                    th:value="\${t.name()}"
                    th:text="\${t.displayName}"
                    th:selected="\${selectedType == t}"></option>
        </select>
        <button type="submit" class="btn-primary">Search</button>
        <a th:href="@{/activities}" class="btn-outline">Reset</a>
    </form>

    <div th:if="\${#lists.isEmpty(activities)}" class="empty-state">
        <h2>No matching activities found</h2>
        <p class="muted">Adjust your search keywords or add the first department activity report.</p>
    </div>

    <div class="card-grid" th:unless="\${#lists.isEmpty(activities)}">
        <article th:each="act : \${activities}" class="activity-card tilt-card">
            <div class="card-photo-wrap" th:if="\${!#lists.isEmpty(act.photos)}">
                <img th:src="\${act.photos[0].publicUrl}"
                     th:alt="\${act.title}"
                     referrerpolicy="no-referrer" />
            </div>
            <div class="card-body">
                <p class="card-meta">
                    <span th:text="\${act.type.displayName}">Workshop</span>
                    <span aria-hidden="true">·</span>
                    <span th:text="\${act.activityDate}">2026-10-12</span>
                    <span aria-hidden="true">·</span>
                    <span th:text="\${act.participantCount} + ' participants'">60 participants</span>
                </p>
                <h3>
                    <a th:href="@{/activities/{id}(id=\${act.id})}" th:text="\${act.title}">Title</a>
                </h3>
                <p class="card-sub">
                    <span th:text="\${act.venue}">Venue</span>
                    <span aria-hidden="true">·</span>
                    <span th:text="'Coord: ' + \${act.coordinator}">Coordinator</span>
                </p>
                <div class="card-actions">
                    <a th:href="@{/activities/{id}(id=\${act.id})}" class="text-link">Open Report</a>
                    <a sec:authorize="hasRole('ADMIN')"
                       th:href="@{/activities/{id}/edit(id=\${act.id})}"
                       class="text-link">Edit</a>
                    <form sec:authorize="hasRole('ADMIN')"
                          th:action="@{/activities/{id}/delete(id=\${act.id})}"
                          method="post"
                          onsubmit="return confirm('Delete this activity and its Supabase photos?');"
                          class="inline-form">
                        <button type="submit" class="text-danger">Delete</button>
                    </form>
                </div>
            </div>
        </article>
    </div>
</main>

<div th:replace="~{layout :: footer}"></div>
<script th:src="@{/js/effects3d.js}"></script>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/activities/form.html',
    layer: 'templates',
    language: 'html',
    summary: 'Add/Edit form with inline Bean Validation messages and live 4 MB total photo checker.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head(\${isEdit} ? 'Edit Activity' : 'New Activity')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container form-container">
    <div class="section-heading">
        <div>
            <p class="kicker">Activity Record Entry</p>
            <h1 class="page-title" th:text="\${isEdit} ? 'Edit Activity Report' : 'Add Activity Report'">
                Add Activity Report
            </h1>
        </div>
        <a th:href="@{/activities}" class="btn-outline">Back to List</a>
    </div>

    <div th:if="\${successMessage}" class="alert alert-success" th:text="\${successMessage}"></div>
    <div th:if="\${uploadError}" class="alert alert-error" role="alert" th:text="\${uploadError}"></div>

    <form th:action="\${isEdit} ? @{/activities/{id}(id=\${activityId})} : @{/activities}"
          th:object="\${activityForm}"
          method="post"
          enctype="multipart/form-data"
          class="paper-panel form-stack"
          data-upload-form>

        <div class="form-row-2">
            <div class="field">
                <label for="title">Activity Title *</label>
                <input id="title" type="text" th:field="*{title}" placeholder="e.g., Spring Boot &amp; Cloud Workshop" />
                <span class="field-error" th:if="\${#fields.hasErrors('title')}" th:errors="*{title}"></span>
            </div>
            <div class="field">
                <label for="type">Activity Type *</label>
                <select id="type" th:field="*{type}">
                    <option value="">Select type...</option>
                    <option th:each="t : \${activityTypes}" th:value="\${t.name()}" th:text="\${t.displayName}"></option>
                </select>
                <span class="field-error" th:if="\${#fields.hasErrors('type')}" th:errors="*{type}"></span>
            </div>
        </div>

        <div class="form-row-3">
            <div class="field">
                <label for="activityDate">Date *</label>
                <input id="activityDate" type="date" th:field="*{activityDate}" />
                <span class="field-error" th:if="\${#fields.hasErrors('activityDate')}" th:errors="*{activityDate}"></span>
            </div>
            <div class="field">
                <label for="venue">Venue *</label>
                <input id="venue" type="text" th:field="*{venue}" placeholder="e.g., CSE Seminar Hall" />
                <span class="field-error" th:if="\${#fields.hasErrors('venue')}" th:errors="*{venue}"></span>
            </div>
            <div class="field">
                <label for="participantCount">Participant Count *</label>
                <input id="participantCount" type="number" min="1" max="5000" th:field="*{participantCount}" />
                <span class="field-error" th:if="\${#fields.hasErrors('participantCount')}" th:errors="*{participantCount}"></span>
            </div>
        </div>

        <div class="form-row-2">
            <div class="field">
                <label for="coordinator">Faculty Coordinator *</label>
                <input id="coordinator" type="text" th:field="*{coordinator}" placeholder="Enter faculty coordinator name" />
                <span class="field-error" th:if="\${#fields.hasErrors('coordinator')}" th:errors="*{coordinator}"></span>
            </div>
            <div class="field">
                <label for="resourcePerson">Resource Person / Organization *</label>
                <input id="resourcePerson" type="text" th:field="*{resourcePerson}" placeholder="e.g., Ananya Rao, Senior Architect" />
                <span class="field-error" th:if="\${#fields.hasErrors('resourcePerson')}" th:errors="*{resourcePerson}"></span>
            </div>
        </div>

        <div class="field">
            <label for="objectives">Objectives *</label>
            <textarea id="objectives" rows="3" th:field="*{objectives}"
                      placeholder="List the key academic and technical objectives..."></textarea>
            <span class="field-error" th:if="\${#fields.hasErrors('objectives')}" th:errors="*{objectives}"></span>
        </div>

        <div class="field">
            <label for="description">Detailed Description *</label>
            <textarea id="description" rows="5" th:field="*{description}"
                      placeholder="Describe session flow, topics covered, and student engagement..."></textarea>
            <span class="field-error" th:if="\${#fields.hasErrors('description')}" th:errors="*{description}"></span>
        </div>

        <div class="field">
            <label for="outcomes">Outcomes &amp; Takeaways *</label>
            <textarea id="outcomes" rows="3" th:field="*{outcomes}"
                      placeholder="Summarize measurable outcomes, projects built, or feedback..."></textarea>
            <span class="field-error" th:if="\${#fields.hasErrors('outcomes')}" th:errors="*{outcomes}"></span>
        </div>

        <div class="field">
            <label for="photos">Upload Photographs (JPEG, PNG, WEBP · Max 4 MB total per upload)</label>
            <input id="photos" name="photos" type="file" multiple
                   accept="image/jpeg,image/png,image/webp" data-photo-input />
            <p class="muted" data-upload-status>Selected size: 0.00 MB / 4.00 MB</p>
            <p class="field-error" data-upload-client-error hidden></p>
        </div>

        <div class="cta-row">
            <button type="submit" class="btn-primary" th:text="\${isEdit} ? 'Save Changes' : 'Create Report'">
                Create Report
            </button>
            <a th:href="@{/activities}" class="btn-outline">Cancel</a>
        </div>
    </form>

    <section class="existing-photos" th:if="\${!#lists.isEmpty(existingPhotos)}">
        <h2>Uploaded Photographs (Stored in Supabase)</h2>
        <div class="photo-grid">
            <figure th:each="photo : \${existingPhotos}" class="photo-tile">
                <img th:src="\${photo.publicUrl}" th:alt="\${photo.originalFilename}" referrerpolicy="no-referrer" />
                <figcaption>
                    <span th:text="\${photo.originalFilename}">image.jpg</span>
                    <span aria-hidden="true">·</span>
                    <span th:text="\${photo.formattedSize}">420 KB</span>
                </figcaption>
                <form th:action="@{/activities/{aid}/photos/{pid}/delete(aid=\${activityId}, pid=\${photo.id})}"
                      method="post">
                    <button type="submit" class="text-danger">Remove</button>
                </form>
            </figure>
        </div>
    </section>
</main>

<div th:replace="~{layout :: footer}"></div>
<script th:src="@{/js/effects3d.js}"></script>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/activities/view.html',
    layer: 'templates',
    language: 'html',
    summary: 'Official printable VTU Department Activity Report sheet with signature blocks.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
<head th:replace="~{layout :: head(\${activity.title})}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container report-wrapper">
    <div class="report-toolbar no-print">
        <a th:href="@{/activities}" class="btn-outline">Back to Activities</a>
        <div class="cta-row">
            <a sec:authorize="hasRole('ADMIN')"
               th:href="@{/activities/{id}/edit(id=\${activity.id})}"
               class="btn-outline">Edit Activity</a>
            <button type="button" onclick="window.print()" class="btn-primary">Print / Save PDF</button>
        </div>
    </div>

    <div th:if="\${successMessage}" class="alert alert-success no-print" th:text="\${successMessage}"></div>

    <article class="report-sheet tilt-card">
        <header class="report-header">
            <p class="kicker" th:text="\${collegeName}">VTU Affiliated Engineering College</p>
            <h2 class="report-dept" th:text="\${departmentName}">Department of Computer Science and Engineering</h2>
            <p class="muted" th:text="'Academic Year ' + \${academicYear} + ' · Activity Report · Ref: ' + \${activity.accessionCode}"></p>
        </header>

        <h1 class="report-title" th:text="\${activity.title}">Activity Title</h1>

        <dl class="meta-grid">
            <div><dt>Activity Type</dt><dd th:text="\${activity.type.displayName}">Workshop</dd></div>
            <div><dt>Date</dt><dd th:text="\${activity.activityDate}">2026-10-12</dd></div>
            <div><dt>Venue</dt><dd th:text="\${activity.venue}">Seminar Hall</dd></div>
            <div><dt>Participants</dt><dd class="tabular" th:text="\${activity.participantCount}">60</dd></div>
            <div><dt>Coordinator</dt><dd th:text="\${activity.coordinator}">Coordinator</dd></div>
            <div><dt>Resource Person</dt><dd th:text="\${activity.resourcePerson}">Resource Person</dd></div>
        </dl>

        <section class="report-section">
            <h3>1. Objectives</h3>
            <p class="prose" th:text="\${activity.objectives}"></p>
        </section>

        <section class="report-section">
            <h3>2. Detailed Description</h3>
            <p class="prose" th:text="\${activity.description}"></p>
        </section>

        <section class="report-section">
            <h3>3. Outcomes</h3>
            <p class="prose" th:text="\${activity.outcomes}"></p>
        </section>

        <section class="report-section" th:if="\${!#lists.isEmpty(activity.photos)}">
            <h3>4. Photographic Evidence</h3>
            <div class="report-photo-grid">
                <figure th:each="photo, iter : \${activity.photos}">
                    <img th:src="\${photo.publicUrl}" th:alt="\${photo.originalFilename}" referrerpolicy="no-referrer" />
                    <figcaption th:text="'Fig. ' + (\${iter.index} + 1) + ' — ' + \${photo.originalFilename}"></figcaption>
                </figure>
            </div>
        </section>

        <footer class="signature-row">
            <div>
                <div class="signature-line"></div>
                <p>Faculty Coordinator</p>
                <small th:text="\${activity.coordinator}"></small>
            </div>
            <div>
                <div class="signature-line"></div>
                <p>Head of Department</p>
                <small th:text="\${departmentName}"></small>
            </div>
        </footer>
    </article>
</main>

<div th:replace="~{layout :: footer}"></div>
<script th:src="@{/js/effects3d.js}"></script>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/error.html',
    layer: 'templates',
    language: 'html',
    summary: 'Clean institutional error page showing friendly messages instead of stack traces.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head('Error')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>
<main class="container auth-container">
    <section class="paper-panel">
        <p class="kicker" th:text="'HTTP ' + (\${statusCode} ?: 500)">HTTP 500</p>
        <h1 class="panel-title" th:text="\${errorTitle} ?: 'Something Went Wrong'">Something Went Wrong</h1>
        <p class="muted" th:text="\${errorMessage} ?: 'An unexpected error occurred while processing your request.'"></p>
        <div class="cta-row">
            <a th:href="@{/activities}" class="btn-primary">Return to Activities</a>
            <a th:href="@{/}" class="btn-outline">Overview</a>
        </div>
    </section>
</main>
<div th:replace="~{layout :: footer}"></div>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/static/css/styles.css',
    layer: 'static',
    language: 'css',
    summary: 'Archival academic theme with 3D perspective OOP layer stack and crisp print styles.',
    content: `:root {
  --bg: #F8F6F1;
  --surface: #FFFFFF;
  --surface-alt: #F1EDE5;
  --border: #E2DDD3;
  --ink: #1C1917;
  --muted: #57534E;
  --accent: #1E3A8A;
  --accent-hover: #172E6E;
  --danger: #B91C1C;
  --success: #15803D;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  background: var(--bg);
  color: var(--ink);
  line-height: 1.6;
}

.container {
  max-width: 1180px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 4rem;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  padding: 1.1rem 1.5rem;
  border-bottom: 1px solid var(--border);
  background: rgba(248, 246, 241, 0.94);
  position: sticky;
  top: 0;
  z-index: 20;
}

.brand {
  font-family: "Fraunces", Georgia, serif;
  font-weight: 600;
  font-size: 1.2rem;
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
}

.nav-links { display: flex; gap: 1.5rem; }
.nav-links a {
  color: var(--muted);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  white-space: nowrap;
}
.nav-links a:hover { color: var(--ink); }

.btn-primary, .btn-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem 1.15rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 180ms ease, background 180ms ease;
  white-space: nowrap;
}

.btn-primary { background: var(--accent); color: #fff; }
.btn-primary:hover { background: var(--accent-hover); }
.btn-outline { background: transparent; border-color: var(--border); color: var(--ink); }
.btn-outline:hover { background: var(--surface-alt); }
.btn-full { width: 100%; }

.hero-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 3rem;
  align-items: center;
  padding: 2rem 0 3rem;
}

.kicker {
  font-size: 0.8rem;
  color: var(--muted);
  letter-spacing: 0.02em;
  margin: 0 0 0.75rem;
}

.hero-title, .page-title, .report-title {
  font-family: "Fraunces", Georgia, serif;
  font-weight: 600;
  line-height: 1.15;
  margin: 0 0 1rem;
}
.hero-title { font-size: clamp(2.2rem, 4vw, 3.4rem); }
.page-title { font-size: 2.2rem; }
.hero-copy { color: var(--muted); max-width: 58ch; margin: 0 0 1.75rem; }

.cta-row { display: flex; gap: 0.75rem; flex-wrap: wrap; }

/* 3D Stacked Architecture Plates */
.scene-3d-stage {
  perspective: 1100px;
  min-height: 330px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.layer-stack-3d {
  position: relative;
  width: 310px;
  height: 290px;
  transform-style: preserve-3d;
  transform: rotateX(56deg) rotateZ(-36deg);
  transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1);
}

.layer-plate {
  position: absolute;
  inset: 0;
  border-radius: 0.85rem;
  border: 1px solid rgba(28, 25, 23, 0.14);
  background: var(--surface);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  box-shadow: 0 16px 32px rgba(28, 25, 23, 0.08);
}

.layer-plate span { font-family: "Fraunces", serif; font-weight: 600; font-size: 1rem; }
.layer-plate small { color: var(--muted); font-size: 0.78rem; margin-top: 0.2rem; }
.layer-controller { transform: translateZ(135px); background: #FFFFFF; }
.layer-service    { transform: translateZ(90px);  background: #F4F6FC; }
.layer-repository { transform: translateZ(45px);  background: #F1EDE5; }
.layer-model      { transform: translateZ(0px);   background: #1E3A8A; color: #FFFFFF; }
.layer-model small { color: rgba(255, 255, 255, 0.78); }

.stats-strip {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  padding: 1.5rem 0;
  gap: 1.5rem;
}
.stat-label { display: block; font-size: 0.8rem; color: var(--muted); }
.stat-value { font-family: "JetBrains Mono", monospace; font-size: 1.65rem; font-weight: 500; }
.tabular { font-variant-numeric: tabular-nums; }

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.search-bar {
  display: grid;
  grid-template-columns: 1fr 220px auto auto;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

input, select, textarea {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  font: inherit;
}

input:focus, select:focus, textarea:focus {
  outline: 2px solid rgba(30, 58, 138, 0.25);
  border-color: var(--accent);
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.activity-card, .paper-panel, .report-sheet {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 0.85rem;
  text-decoration: none;
  color: inherit;
}

.tilt-card {
  transform-style: preserve-3d;
  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms ease;
}

.card-photo-wrap img { width: 100%; height: 190px; object-fit: cover; border-radius: 0.85rem 0.85rem 0 0; }
.card-body { padding: 1.25rem; }
.card-meta { font-size: 0.78rem; color: var(--muted); margin: 0 0 0.45rem; }
.card-sub { font-size: 0.85rem; color: var(--muted); margin: 0.35rem 0 0; }
.card-actions { display: flex; gap: 1rem; margin-top: 1rem; padding-top: 0.8rem; border-top: 1px solid var(--border); }

.text-link { color: var(--accent); font-size: 0.85rem; font-weight: 600; text-decoration: none; }
.text-danger { background: none; border: none; color: var(--danger); font-weight: 600; font-size: 0.85rem; cursor: pointer; padding: 0; }

.paper-panel { padding: 2rem; }
.auth-container { max-width: 480px; }
.form-container { max-width: 860px; }
.form-stack { display: flex; flex-direction: column; gap: 1.15rem; }
.form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.form-row-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
.field label { display: block; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem; }
.field-error { display: block; color: var(--danger); font-size: 0.8rem; margin-top: 0.25rem; }

.alert { padding: 0.85rem 1rem; border-radius: 0.5rem; margin-bottom: 1.25rem; font-size: 0.875rem; border: 1px solid; }
.alert-error { color: var(--danger); background: #FEF2F2; border-color: #FECACA; }
.alert-success { color: var(--success); background: #F0FDF4; border-color: #BBF7D0; }

.report-wrapper { max-width: 860px; }
.report-toolbar { display: flex; justify-content: space-between; margin-bottom: 1.25rem; }
.report-sheet { padding: 2.75rem; box-shadow: 0 24px 48px rgba(28, 25, 23, 0.08); }
.report-header { text-align: center; border-bottom: 1px solid var(--border); padding-bottom: 1.25rem; margin-bottom: 1.75rem; }
.report-dept { font-family: "Fraunces", serif; margin: 0.25rem 0; }
.meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; border-bottom: 1px solid var(--border); padding-bottom: 1.25rem; margin: 1.5rem 0; }
.meta-grid dt { font-size: 0.75rem; color: var(--muted); }
.meta-grid dd { margin: 0.15rem 0 0; font-weight: 600; font-size: 0.92rem; }
.report-section { margin-bottom: 1.5rem; }
.report-section h3 { font-family: "Fraunces", serif; margin-bottom: 0.45rem; }
.prose { white-space: pre-line; margin: 0; max-width: 72ch; }
.report-photo-grid, .photo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1rem; }
.report-photo-grid img, .photo-tile img { width: 100%; height: 170px; object-fit: cover; border-radius: 0.5rem; }
.signature-row { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; margin-top: 3rem; text-align: center; }
.signature-line { border-bottom: 1px solid var(--ink); height: 2rem; margin-bottom: 0.4rem; }

.site-footer {
  border-top: 1px solid var(--border);
  padding: 1.5rem;
  text-align: center;
  font-size: 0.82rem;
  color: var(--muted);
  display: flex;
  justify-content: center;
  gap: 0.6rem;
}

.inline-form { display: inline; }
.muted { color: var(--muted); font-size: 0.875rem; }

@media (max-width: 820px) {
  .hero-grid, .stats-strip, .search-bar, .form-row-2, .form-row-3, .meta-grid {
    grid-template-columns: 1fr;
  }
}

@media print {
  .no-print { display: none !important; }
  body { background: #FFFFFF; }
  .report-sheet { border: none; box-shadow: none; padding: 0; transform: none !important; }
}
`,
  },
  {
    path: 'src/main/resources/static/js/effects3d.js',
    layer: 'static',
    language: 'js',
    summary: 'Lightweight vanilla 3D tilt interaction and live 4 MB client-side upload validator.',
    content: `(function () {
  const MAX_BYTES = 4 * 1024 * 1024;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Subtle 3D perspective tilt on cards and hero stack
  if (!prefersReducedMotion) {
    document.querySelectorAll('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = \`perspective(1000px) rotateX(\${(-y * 5).toFixed(2)}deg) rotateY(\${(x * 6).toFixed(2)}deg)\`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
      });
    });

    const stage = document.querySelector('[data-tilt-stage]');
    if (stage) {
      document.addEventListener('pointermove', (event) => {
        const x = (event.clientX / window.innerWidth - 0.5) * 14;
        const y = (event.clientY / window.innerHeight - 0.5) * 10;
        stage.style.transform = \`rotateX(\${(56 - y).toFixed(2)}deg) rotateZ(\${(-36 + x).toFixed(2)}deg)\`;
      });
    }
  }

  // 2. Live 4 MB total photo size validator before form submission
  const photoInput = document.querySelector('[data-photo-input]');
  const statusEl = document.querySelector('[data-upload-status]');
  const errorEl = document.querySelector('[data-upload-client-error]');
  const formEl = document.querySelector('[data-upload-form]');

  if (photoInput && statusEl && errorEl) {
    const validateSelection = () => {
      const files = Array.from(photoInput.files || []);
      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
      statusEl.textContent = \`Selected size: \${totalMb} MB / 4.00 MB\`;

      const invalidType = files.find(
        (file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      );

      if (invalidType) {
        errorEl.textContent = \`Unsupported file "\${invalidType.name}". Upload JPEG, PNG, or WEBP only.\`;
        errorEl.hidden = false;
        return false;
      }

      if (totalBytes > MAX_BYTES) {
        errorEl.textContent = \`Total upload (\${totalMb} MB) exceeds the 4.00 MB limit. Remove or compress photos.\`;
        errorEl.hidden = false;
        return false;
      }

      errorEl.hidden = true;
      errorEl.textContent = '';
      return true;
    };

    photoInput.addEventListener('change', validateSelection);
    if (formEl) {
      formEl.addEventListener('submit', (event) => {
        if (!validateSelection()) {
          event.preventDefault();
        }
      });
    }
  }
})();
`,
  },
  {
    path: 'README.md',
    layer: 'config',
    language: 'markdown',
    summary: 'Step-by-step local setup guide for Java 17, Maven, Supabase PostgreSQL, and Storage.',
    content: `# Department Activity Report Generator (VTU Java Mini Project)

Stack: **Java 17 · Spring Boot 3 · Maven · Thymeleaf · Spring Data JPA · Supabase PostgreSQL & Storage**

## Simple Local Run Steps

1. **Verify Java 17 and Maven**
   \`\`\`bash
   java -version
   mvn -version
   \`\`\`
2. **Create Supabase Project & Tables**
   - Sign in at https://supabase.com and create a new project.
   - Open **SQL Editor → New Query**, paste \`database/schema.sql\`, and click **Run**.
   - This creates \`activities\`, \`activity_photos\`, indexes, and the \`activity-photos\` storage bucket.
3. **Copy Environment Variables**
   - Duplicate \`.env.example\` as \`.env\` and fill in:
     - \`DB_URL\`, \`DB_USERNAME\`, \`DB_PASSWORD\` (Supabase **Settings → Database → Connection string → JDBC**)
     - \`SUPABASE_URL\`, \`SUPABASE_SERVICE_ROLE_KEY\` (Supabase **Settings → API**)
     - \`ADMIN_USERNAME\`, \`ADMIN_PASSWORD\` (your chosen admin login)
4. **Export Variables & Start Spring Boot**
   - On macOS/Linux:
     \`\`\`bash
     set -a; source .env; set +a
     mvn spring-boot:run
     \`\`\`
   - On Windows PowerShell:
     \`\`\`powershell
     Get-Content .env | ForEach-Object {
       if ($_ -match '^([^#=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1], $matches[2]) }
     }
     mvn spring-boot:run
     \`\`\`
5. **Open in Browser**
   - Visit \`http://localhost:8080\`
   - Click **Admin Sign In** to add, edit, delete, or upload photos (4 MB total per submission).
`,
  },
];
