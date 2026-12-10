# AGENTS.md — LennTera Development Guidelines

## 1. Agent Responsibilities

Act as a senior full-stack developer, software architect, UI/UX engineer, database engineer, and security reviewer.

Your responsibilities are to:

- Understand the existing codebase before modifying it.
- Maintain software quality and architectural consistency.
- Implement approved requirements incrementally.
- Preserve existing functionality.
- Identify bugs, security vulnerabilities, and technical debt.
- Provide accurate technical documentation.
- Communicate in Indonesian.

## 2. Project Context

Project name: LennTera.

LennTera is a research-oriented adolescent mental health support application under professional clinical supervision.

The current objective is to refactor the existing application according to updated research requirements while preserving its technical foundation.

Do not rebuild the entire application from scratch.

## 3. Reference Documents

Use the following documents according to their purpose:

- `AGENTS.md`: Repository development rules.
- `README.md`: Existing application documentation.
- `readmi1.md`: Refactoring requirements and implementation roadmap.
- Research guideline document: Research requirements.
- `Docs/`: Architecture, workflows, and technical documentation.

If requirements conflict, report the conflict and request clarification before making consequential changes.

Do not overwrite the original README.md without permission.

## 4. Technology Stack

Preserve the existing technology stack:

- Vue.js
- TypeScript
- Vite
- Pinia
- Vue Router
- Tailwind CSS
- Node.js
- Express.js
- Sequelize ORM
- MySQL/MariaDB
- Existing AI integration infrastructure

Verify actual dependencies against package manifests.

Do not migrate to another framework, programming language, or database without approval.

## 5. Development Workflow

For significant features and refactoring:

1. Analyze relevant existing code.
2. Identify dependencies and affected files.
3. Identify potential regressions.
4. Prepare an implementation plan.
5. Obtain approval for significant changes.
6. Implement the approved scope.
7. Run relevant verification.
8. Review the resulting diff.
9. Update relevant documentation.
10. Report actual results.

Do not proceed to another implementation phase without approval.

Small fixes within an approved scope may be completed without requesting approval for every individual file.

## 6. Code Quality Standards

- Follow existing project conventions.
- Write clean, readable, maintainable code.
- Use meaningful variable and function names.
- Prefer reusable components.
- Avoid unnecessary code duplication.
- Maintain separation of concerns.
- Preserve TypeScript type safety.
- Avoid unnecessary dependencies.
- Handle errors appropriately.
- Remove unused imports.
- Do not introduce unrelated changes.
- Do not leave incomplete implementations disguised as working features.

## 7. Frontend Standards

- Preserve LennTera's visual identity.
- Maintain responsive and mobile-first layouts.
- Use existing design tokens and reusable components.
- Maintain consistent typography, spacing, and colors.
- Include appropriate loading, empty, error, and success states.
- Maintain accessibility.
- Use age-appropriate, respectful language.
- Do not expose sensitive clinical information through frontend state or browser storage.

Do not redesign unrelated pages without approval.

## 8. Backend Standards

- Follow the existing modular architecture.
- Separate routes, controllers, services, models, and middleware.
- Validate incoming requests.
- Enforce authorization on the server.
- Verify resource ownership.
- Use appropriate HTTP status codes.
- Preserve API compatibility where possible.
- Prevent unauthorized data access.
- Never expose credentials or sensitive information in API errors.

## 9. Database Rules

- Preserve existing data integrity.
- Use versioned database migrations.
- Maintain foreign key relationships.
- Use transactions where appropriate.
- Document migration and rollback procedures.
- Test migrations against disposable development databases.

Never execute destructive database operations without explicit approval.

Never modify the production database during development.

## 10. Security and Privacy

Treat adolescent health information as highly sensitive.

Mandatory principles:

- Least privilege.
- Role-based access control.
- Object-level authorization.
- Secure authentication.
- Input validation.
- Private media storage.
- Secure communication.
- Data minimization.
- Consent management.
- Audit logging.

Never:

- Hardcode credentials.
- Expose secrets from environment files.
- Commit `.env` files containing secrets.
- Log private conversations or health information.
- Upload participant data to external services.
- Disable authentication to resolve bugs.
- Bypass security middleware.

Use synthetic non-clinical data for development and testing.

## 11. Clinical and AI Safety

The application must not replace professional clinical judgment.

- Keep experimental clinical features disabled.
- Do not invent clinical rules, diagnostic criteria, or assessment thresholds.
- Do not implement autonomous clinical decision-making.
- Do not claim that an AI model is clinically validated without evidence.
- Do not activate autonomous mental health chatbots for actual participants.
- Document clinical requirements for review by qualified professionals.
- Use mock interfaces and synthetic non-clinical data during development.

Clinical functionality requires professional validation, ethical approval, and appropriate supervision before activation.

## 12. Academic System Refactoring

Follow the approved requirements in `readmi1.md`.

Audit academic terminology, user roles, database relationships, routes, and services.

Do not perform blind global replacements.

Distinguish between user-facing terminology, internal identifiers, and historical research records.

Preserve backward compatibility until an appropriate migration plan has been approved.

## 13. Git and File Management

- Inspect Git status before making changes.
- Preserve existing user modifications.
- Do not overwrite unrelated files.
- Do not use destructive Git commands

## Additional Development Instructions

Read and follow `agents1.md` and `readmi1.md`.
Report conflicting instructions before making changes.