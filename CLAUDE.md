# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Monorepo with two apps plus docs (the git root is `doctor-dispensary-application-2.2`):

- `dispensary/` — Spring Boot 3.5 / **Java 21** REST backend (package `com.anucode.dispensary`). Trust `pom.xml` over `README.md` (which says Java 17 / in-memory H2).
- `dispensapro/` — React 19 + TypeScript + MUI v7 frontend, built with Create React App (`react-scripts`).
- `doc/` — `API-Documentation.md` (endpoint reference), `Authentication-Operations.md` (tenant provisioning, JWT key rotation), `postman/` collections, `ai/ai-start.md`.
- `dispensapro/openspec/` — spec-driven change workflow (see below).

`doc/ai/ai-start.md` and parts of `README.md` are **outdated** (they say auth is not implemented and Consults is a placeholder; both are wrong now). Read the code.

## Commands

Backend (run from `dispensary/`; Windows wrapper `mvnw.cmd`, otherwise `./mvnw`):

```bash
./mvnw spring-boot:run                      # API on :8080
./mvnw test                                 # only a context-load smoke test exists
./mvnw test -Dtest=ClassName#method         # single test
```

Frontend (run from `dispensapro/`):

```bash
npm install
npm start                                   # dev server on :3005 (PORT is set in dispensapro/.env)
npm test                                    # CRA/Jest, watch mode
npm test -- --watchAll=false src/features/consults/utils/frequency.test.ts   # single file, one run
npm run build
```

Test coverage is near zero (backend: one smoke test; frontend: `App.test.tsx` and `frequency.test.ts`). There is no separate lint script; ESLint runs through CRA (`react-app` config).

Local ports: frontend `http://localhost:3005`, API `http://localhost:8080`, H2 console `http://localhost:8080/h2-console` (JDBC `jdbc:h2:file:./data/dispensary`, user `sa`, blank password).

**Changing the frontend port requires also changing the backend CORS origin** (`app.cors.allowed-origins` in `application.properties`, default in `CorsConfig.java`), otherwise every API call fails.

## Backend architecture

- Layers: `controllers` → `services` (interfaces) + `services/serviceImpl` → `repos` (Spring Data JPA) → `entities`. `dtos` are separate request/response classes; `exception/GlobalExceptionHandler` maps the many custom exceptions to HTTP responses.
- **Database is H2 in file mode** (`dispensary/data/dispensary.mv.db`, `MODE=MYSQL`) with `spring.jpa.hibernate.ddl-auto=update`. There is **no migration tool**: schema changes are made by editing entities, and Hibernate adds tables/columns on startup. The database files in `dispensary/data/` are git-ignored (untracked since 2026-12-21, after a `git stash` reset the live data). A fresh clone has no database; the backend creates it and DataInitializer seeds it on first start.
- `config/DataInitializer` is a `CommandLineRunner` that runs on **every** startup and idempotently seeds the `HMA001` tenant, system roles/permissions and demo users (`doctor`, `nurse`, `pharmacist`, `admin`, password `password123`). The `app.data.initialize` property is not actually read.
- **Multi-tenancy and auth** span several files and must be understood together:
  - `filters/JwtAuthenticationFilter` validates the Bearer token and sets `TenantContext` (tenant id + current user id) from the JWT claims.
  - `filters/TenantFilter` derives the tenant from the request **subdomain** (`hma001.example.com` → tenant code `HMA001`). On `localhost`/`127.0.0.1` it skips derivation; login then takes `tenantCode` from the request body. The `X-Tenant-ID` header sent by the frontend is informational only and ignored.
  - Services and controllers read the tenant via `TenantContext.getTenantId()`; every query/entity is tenant-scoped, and cross-tenant access should surface as not found.
  - `SecurityConfig`: stateless JWT, all routes authenticated except `/api/auth/login|refresh|logout` and `/h2-console/**`; `@EnableMethodSecurity` is on.
  - Authorization is permission-based: `@PreAuthorize("hasAuthority('" + Permissions.X + "')")` using the constants in `security/Permissions.java` (e.g. `PATIENT_EDIT`, `CONSULT_VIEW`, `DISCOUNTS_ADD`). New permissions must be added there and seeded in `DataInitializer`, and exposed to the UI via the login response.
- Domain flow: queue entry → visit → prescription → prescription items; each visit gets a prescription and a `Bill` created automatically (bill has doctor fee, medicine total, doctor/pharmacy discount percentages, grand total). Dispensing is a single backend transaction (`POST /prescriptions/{id}/complete-dispense`) that validates stock, decrements `Medicine.quantity` and writes `Dispense` audit rows. The doctor fee is snapshotted onto the bill from `User.doctorCharge`.

## Frontend architecture

Feature-sliced under `dispensapro/src/features/<feature>/{components,hooks,pages,services,types.ts}`; the detailed conventions are in `.windsurf/rules/frontend-architecture.md` (follow them). The important points:

- Pages call feature hooks (`use<Feature>`), hooks call `services/<feature>Service` objects, services call the shared axios `services/apiClient.tsx`. Never call `axios` directly or set auth/tenant headers in individual calls.
- `apiClient` request interceptor adds the Bearer token; the response interceptor does a **single automatic refresh on 401** (retrying the original request, otherwise clearing tokens and redirecting to `/login`) and shows a global snackbar on errors unless the request sends the `x-suppress-snackbar` header. Its `baseURL` is hardcoded to `http://localhost:8080` (the `REACT_APP_API_BASE_URL` mentioned in docs is not used).
- Routing is centralised in `src/routes.tsx`; each route is wrapped in `ProtectedRoute requiredPermission="..."`. In components use `<Can permission="...">` or the `useHasPermission` hooks (`hooks/usePermissions.ts`) to gate UI by permission.
- Redux (`store.tsx`) holds only cross-feature state: `auth` (tokens), `user` (profile + permissions), `consultationSession`. The consultation session slice is mirrored to `sessionStorage` by a `store.subscribe` in `store.tsx` (`store/sessionStoragePersist.ts`). Everything else is local state in hooks.
- Use `showSnackbar` (not `react-hot-toast` directly), `dayjs`/`utils/formatDate`, and the shared components in `src/components` (`DataTable`, `DialogModal`, `ElevatedCard`, `SectionCard`, ...) before building new ones. There are no path aliases; imports are relative.
- The consultation workspace is `features/consults/pages/ConsultsPage.tsx`, orchestrated by `hooks/useConsultation.ts` (start consultation → add prescription items → calculate bill → finalize cascade). The pharmacist side is `features/dispensing`.

## OpenSpec workflow

Planned work lives in `dispensapro/openspec/changes/<name>/` (`proposal.md`, `design.md`, `specs/*/spec.md`, `tasks.md`), schema `spec-driven`. Use the `openspec-*` skills / `opsx` commands under `dispensapro/.claude/` to propose, apply, sync and archive changes; `npx openspec validate <change>` (run in `dispensapro/`) checks one. Tick tasks off in `tasks.md` as they are implemented. `dispensapro/openspec/bugs.md` tracks known bugs.

Four planned changes are specified but not yet implemented and build on each other: `consultation-draft-persistence` (foundation) → `consultation-workspace-layout` → `consultation-clinical-tabs` and `patient-context-panel`. Some older changes (for example `consultation-session-persistence`) are mostly done but not archived; the draft-persistence change supersedes its client-side storage of clinical notes.
