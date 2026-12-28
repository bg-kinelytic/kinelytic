# Coding rules

These rules apply to everyone working on this repository, including AI coding
agents. They guide decisions; they do not justify changing unrelated code.

## Priorities

1. Make the website easy to grow and maintain.
2. Deliver a professional, aesthetically consistent experience.
3. Keep development flexible and the website portable.
4. Maintain clear, reliable, high-quality code.

Do not skip design, implementation, accessibility, or verification steps to
save time. If a necessary step cannot be completed, explain the limitation
instead of claiming the work is finished.

## Before making changes

- Understand the request, inspect the relevant code, and identify affected
  pages, styles, assets, integrations, and deployment assumptions.
- Preserve existing behavior and content unless the change requires otherwise.
  Do not overwrite another contributor's uncommitted work.
- For consequential architecture or behavior decisions, clarify requirements
  and trade-offs before implementation. Prefer a simple design that supports
  expected growth over speculative features or abstraction.
- Reuse existing patterns where appropriate. Improve a pattern when it blocks
  the requested work, without turning a focused change into a broad rewrite.

## Architecture and portability

- The site currently uses static HTML, CSS, images, and an external form
  service. Do not assume a framework, build system, backend, or hosting setup
  exists. Introduce one only when the requirements justify it.
- As the site grows, organize code by purpose and use shared layouts,
  components, and design tokens where they reduce meaningful duplication.
  Keep content, presentation, and behavior clearly separated.
- Design new structures so future products can be showcased with their own
  imagery and information without duplicating entire pages. Introduce shared
  product layouts or content structures when needed, but do not build a
  speculative catalog or invent product details before they are available.
- Prefer standard web technologies and portable, well-supported tools. Avoid
  unnecessary coupling to a hosting provider or third-party service. Document
  unavoidable dependencies, configuration, and migration implications.
- Add dependencies only when they provide clear value. Check maintenance,
  security, licensing, and compatibility; use the project's package manager
  and lockfile if a package-based build is introduced.
- Do not add a backend, database, or complex client-side framework merely for
  future possibilities. Reassess the architecture when concrete needs arise.

## Design and user experience

- Treat each change as part of a cohesive visual system: typography, color,
  spacing, imagery, interaction states, and layout should feel intentional
  and consistent with the brand.
- Make the website image-focused: give purposeful, high-quality imagery a
  prominent role in telling the company's story and presenting its work.
  Leave room for future product photography without sacrificing readable
  content, accessibility, or performance.
- A distinctive, human-crafted appearance is mandatory. Ground visual choices
  and copy in Kinelytic Sport's identity, audience, and real content rather
  than relying on generic AI-style website templates or marketing language.
- Avoid formulaic combinations of decorative gradients, repetitive cards,
  oversized rounded elements, stock-like imagery, and ornamental animations.
  These elements are not forbidden, but each must serve a clear purpose and
  fit the brand. Favor deliberate composition, restrained effects, authentic
  imagery, and specific, natural language.
- Review the finished design as a whole for originality and visual coherence
  on desktop and mobile. When the brand direction is unclear, ask for guidance
  rather than inventing brand claims or treating a generic design as finished.
- Design for small and large screens. Check readability, alignment, navigation,
  and interactive elements at representative viewport sizes.
- Use responsive layouts and appropriately sized, optimized images. Avoid
  unnecessary downloads, layout shifts, and heavy scripts or dependencies.
- Provide clear hover, focus, loading, success, and error states where relevant.
  Do not rely on color alone to convey meaning. Respect reduced-motion
  preferences when adding animation.
- Preserve or improve accessibility: use semantic HTML, logical heading
  structure, meaningful alternative text, associated form labels, keyboard
  access, visible focus, and sufficient contrast. Aim for WCAG 2.2 AA.
- Keep existing French content and language settings unless a change explicitly
  calls for another language. Write clear, consistent copy and plan for
  localization before introducing multilingual features.

## Implementation quality

- Write readable, focused code with descriptive names and consistent formatting.
  Follow existing conventions unless there is a good reason to improve them.
- Keep changes cohesive and scoped to the request. Avoid duplicate logic,
  unnecessary abstractions, dead code, and unrelated reformatting.
- Use comments to explain non-obvious intent or constraints, not to restate code.
  Update related documentation when behavior, configuration, or workflows change.
- Validate inputs and handle errors explicitly. Never hide failures or present a
  failed operation as successful.
- Keep secrets and credentials out of the repository and client-side code.
  Treat browser code and submitted data as untrusted. Minimize personal data
  collection and review privacy and security implications of integrations.
- Preserve the contact form and domain configuration unless a change explicitly
  addresses them. Verify external service requirements rather than assuming
  submissions or deployment will work.

## Automated testing

- Every new feature or function must include automated tests as part of the
  same change. Test observable requirements and relevant edge cases, not
  implementation details or trivial constants.
- Choose the appropriate level of testing: unit tests for isolated logic and
  integration or browser tests for behavior involving pages and user
  interactions. Static-site features can also be tested in a browser.
- Add a focused regression test when fixing a bug. Use test doubles or safe
  test environments for external services; do not send real submissions.
- If suitable test tooling does not exist, introduce the smallest maintained,
  portable setup that can test the change and document how to run it.
- Run the relevant tests before delivery. If tests cannot be added or run,
  report the blocker explicitly and do not claim the work is complete.
- Automated tests complement, but do not replace, manual visual and
  accessibility checks.

## Verification and delivery

- Review the finished change against the actual requirements and inspect the
  diff for unintended changes.
- Run the relevant automated tests, linters, and build checks.
- For visual changes, inspect affected pages at representative desktop and
  mobile sizes and check keyboard interaction. Test integrations safely; do not
  submit real contact messages without authorization.
- Check that existing links, images, and affected functionality still work.
  Record what was tested and clearly report anything not verified or blocked.
- Use a feature branch and a pull request for review when collaborating.
  After verifying each major change, commit it separately using the subject
  `XXXYY - [short description]`: `XXX` is a three-letter uppercase change type 
  (for example, `STL` for style or `CNT` for content), and `YY` is its 
  two-digit sequence number. A brief, description 5-7 word description follows.
  Check existing commit history and increment the number for that prefix; ask
  for guidance if the sequence exceeds 99. Do not include unrelated changes.
- Do not push, merge, or deploy unless authorized. Confirm the actual hosting
  and deployment process before changing production settings.
